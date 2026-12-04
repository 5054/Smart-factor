-- 005: fit the 003 tables to transition() (api/src/lib/transitions.js), which
-- changes a row's state with a plain UPDATE, and close two gaps in 004.

-- ------------------------------------------------- on_hold and held_from (003)
-- transition() sets only `state`, so the database fills held_from itself:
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

-- ------------------------------------------- payout leg retries and references
-- * failed -> pending is a retry: attempts goes up by itself.
-- * Zamtel's payout reference can be saved while the leg is still pending
--   (Zamtel answers 202 with a reference before the payout completes), so a
--   reference is required to complete, no longer forbidden before.
-- * A completed leg never changes again.
-- The trigger name sorts before settlement_legs_check, so it runs first.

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

-- ------------------------------------------------- ordered transition times
-- now() is the same for every statement in a transaction. transition() finds
-- where an on_hold came from by the latest `at`, so two moves in one
-- transaction need their real order.

alter table status_transitions alter column at set default clock_timestamp();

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
