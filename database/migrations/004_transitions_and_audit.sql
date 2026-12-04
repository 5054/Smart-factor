-- 004: state history, the audit log, and fixes so api/src/lib/transitions.js
-- (Kelvin, #16) works with the 003 tables.
-- Design: docs/financing-design.md section 4 (status_transitions, audit_events),
-- docs/api-contract.md "Audit event", docs/backend-design.md rule 3.

-- -------------------------------------------------------- status_transitions
-- One row per state change of an invoice, financing request or payout leg,
-- written by transition() in the same transaction as the change. Append-only.
-- Column names are the ones transition() inserts.

create type transition_entity as enum ('invoice', 'financing', 'settlement_leg');
create type transition_actor as enum ('user', 'system');

create table status_transitions (
  id            bigint generated always as identity primary key,
  entity_type   transition_entity not null,
  entity_id     uuid not null,
  from_state    text not null,
  to_state      text not null,
  actor_user_id uuid references users (id),
  actor         transition_actor not null,
  reason        text,
  -- clock_timestamp(), not now(): two changes in one transaction still get their real order.
  at            timestamptz not null default clock_timestamp(),
  constraint status_transitions_changes_state check (to_state <> from_state),
  constraint status_transitions_actor check ((actor = 'system') = (actor_user_id is null))
);

create index status_transitions_entity on status_transitions (entity_type, entity_id, at desc);

create trigger status_transitions_append_only before update or delete on status_transitions
  for each row execute function forbid_change();

-- -------------------------------------------------------------- audit_events
-- The tamper-evident audit log (FR-M-004). Module 4 (Kondwani) owns the writer
-- and GET /audit/verify: hash = SHA-256 of prev_hash + the event's canonical
-- JSON. The database keeps the chain a single line: every hash is unique, each
-- event points to a different previous event, and only the first has none.

create table audit_events (
  event_id   bigint generated always as identity primary key,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9_]*$'),
  mark_id    text check (mark_id = upper(btrim(mark_id))),
  actor      text not null check (btrim(actor) <> ''),  -- a user id, or 'system'
  payload    jsonb not null,
  request_id text,                                       -- X-Request-Id (backend-design section 2)
  created_at timestamptz not null default clock_timestamp(),
  prev_hash  text check (prev_hash ~ '^[0-9a-f]{64}$'),
  hash       text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  constraint audit_events_one_successor unique (prev_hash)
);

-- Only the first event in the chain has no previous hash.
create unique index audit_events_one_genesis on audit_events ((prev_hash is null)) where prev_hash is null;
create index audit_events_mark_id on audit_events (mark_id);

create trigger audit_events_append_only before update or delete on audit_events
  for each row execute function forbid_change();

-- ------------------------------------------- no TRUNCATE on append-only tables
-- Row triggers don't fire on TRUNCATE, so history tables refuse it separately.

create trigger invoice_verifications_no_truncate before truncate on invoice_verifications
  for each statement execute function forbid_change();
create trigger buyer_decisions_no_truncate before truncate on buyer_decisions
  for each statement execute function forbid_change();
create trigger buyer_commitments_no_truncate before truncate on buyer_commitments
  for each statement execute function forbid_change();
create trigger wallet_transactions_no_truncate before truncate on wallet_transactions
  for each statement execute function forbid_change();
create trigger collections_no_truncate before truncate on collections
  for each statement execute function forbid_change();
create trigger settlement_legs_no_truncate before truncate on settlement_legs
  for each statement execute function forbid_change();
create trigger status_transitions_no_truncate before truncate on status_transitions
  for each statement execute function forbid_change();
create trigger audit_events_no_truncate before truncate on audit_events
  for each statement execute function forbid_change();

-- ------------------------------------------- fix: on_hold and held_from (003)
-- transition() changes only `state`. The database now fills held_from itself:
-- going on hold records where from, and leaving clears it. Leaving may only go
-- back to that state, or to under_review for a person to decide.

create function track_financing_hold() returns trigger
language plpgsql as $$
begin
  if new.state = 'on_hold' and old.state <> 'on_hold' then
    new.held_from := old.state;
  elsif old.state = 'on_hold' and new.state <> 'on_hold' then
    if new.state not in (old.held_from, 'under_review') then
      raise exception 'a financing on hold returns to %, not %', old.held_from, new.state
        using errcode = 'check_violation';
    end if;
    new.held_from := null;
  end if;
  return new;
end;
$$;

create trigger financing_requests_track_hold before update of state on financing_requests
  for each row execute function track_financing_hold();

-- ------------------------------------- fix: payout leg retries and references
-- transition() changes only `state`.
-- * failed -> pending is a retry: attempts now goes up by itself.
-- * Zamtel's payout reference can be saved while the leg is still pending
--   (Zamtel answers 202 with a reference before the payout completes), so a
--   reference is required for completed, no longer forbidden before.
-- * A completed leg never changes again.
-- Trigger names sort before settlement_legs_check, so these run first.

create function prepare_settlement_leg_update() returns trigger
language plpgsql as $$
begin
  if old.state = 'completed' and new is distinct from old then
    raise exception 'a completed payout leg never changes' using errcode = 'check_violation';
  end if;
  if old.state = 'failed' and new.state = 'pending' and new.attempts = old.attempts then
    new.attempts := old.attempts + 1;
  end if;
  return new;
end;
$$;

create trigger settlement_legs_auto_retry before update on settlement_legs
  for each row execute function prepare_settlement_leg_update();

alter table settlement_legs drop constraint settlement_legs_completed_has_ref;
alter table settlement_legs add constraint settlement_legs_completed_has_ref
  check (state <> 'completed' or provider_ref is not null);
