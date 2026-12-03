# Branch structure (proposed)

> **Status: proposal by Ephraim, awaiting the team leader's approval.** Until George approves it, the current branch guide in the [README](../README.md#branch-guide) still applies. Nothing on GitHub has been renamed or deleted.

## The idea

Three long-lived branches instead of eight: one for the app, one for the server side, and `main` for deployment.

```
frontend ──┐
           ├──→ main  (deployment)
backend ───┘
```

| Branch | What goes in it | Who works in it |
| --- | --- | --- |
| `main` | Deployed, working app only. The version ZRA and the judges see. | Team leader merges only |
| `frontend` | The Flutter app (`mobile/`): every screen, for every module | George, Kelvin, Ephraim, Kondwani (their screens) |
| `backend` | `rules-engine/`, `mock-services/` (ZRA VSDC, lender, Zamtel Money), Supabase (database, auth, Edge Functions, SMS hook), audit log | Kelvin, Ephraim, Kondwani |

## How work reaches `main`

Several people share `frontend` and `backend`, so nobody pushes to them directly. Each piece of work gets a short-lived branch that is deleted after merging:

```
frontend/<task>  →  pull request  →  frontend  ┐
                                               ├→  pull request  →  main
backend/<task>   →  pull request  →  backend   ┘   (leader only,
                                                    Rhoda has tested)
```

Examples:

| Task branch | Merges into |
| --- | --- |
| `frontend/signup` | `frontend` |
| `frontend/buyer-confirm` | `frontend` |
| `frontend/financing-offer` | `frontend` |
| `backend/rules-engine` | `backend` |
| `backend/mock-lender` | `backend` |
| `backend/audit-log` | `backend` |

1. Branch from `frontend` or `backend`, named `frontend/<task>` or `backend/<task>`.
2. Keep it small: one screen, one endpoint or one rule.
3. Open a pull request into `frontend` or `backend`. The team leader approves.
4. Rhoda tests `frontend` and `backend` together before a release.
5. The team leader merges into `main` to deploy.

`main`, `frontend` and `backend` are protected: no direct pushes, every merge needs approval.

## Where existing work moves

| Today | Moves to |
| --- | --- |
| `feature/auth-supplier` (Flutter app, login screens) | `frontend` |
| `develop` + `feature/buyer-verification` (mock ZRA service) | `backend` |
| `feature/financing-settlement` (rules engine money arithmetic) | `backend` |
| `feature/intelligence-oversight` | `backend` / `frontend` (no code yet) |
| `test/qa` | Test plans live in `docs/testing/` on `main` (no code yet) |
| `docs/assign-owners` | Delete: already merged into `main` |

Old branches are deleted **only after** their work is merged into `frontend` or `backend`, so nothing is lost.

## Docs and tests

- **Docs** (`docs/`, README): pull request straight into `main`, approved by the team leader.
- **Tests** live next to the code they test: Flutter tests in `frontend`, rules-engine and mock-service tests in `backend`.

## Files to update once approved

- `README.md`: branch guide and "How work reaches `main`"
- `CONTRIBUTING.md`: target branches in the rules and the daily routine
- `.github/pull_request_template.md`: "Target branch is `develop`" checklist item
- `scripts/protect-branches.sh`: protect `frontend` and `backend` instead of `develop`
- GitHub default branch, if it changes
