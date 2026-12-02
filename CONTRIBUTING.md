# Contributing

## Rules everyone follows

- **Never push directly to `main` or `develop`.** Both are protected; pushes will be rejected.
- Work on your assigned branch (see README). Need a new branch? Name it `feature/<short-name>`, or `fix/<short-name>` and branch from `develop`.
- Dev 3 and Dev 4 start UI work only after `feature/app-scaffold` is merged into `develop`, then merge `develop` into their branch.
- Changes to `docs/api-contract.md` need review from both Dev 1 and Dev 2.
- No video files in Git; share recordings through the team Google Drive folder.
- Every change reaches `develop` through a pull request that the leader approves.
- Keep pull requests small (one screen, one endpoint or one rule at a time).
- Resolve every review comment before merge.

## Commit messages

Use a short type prefix:

```
feat: add QR scanner to add-invoice screen
fix: correct VAT wallet balance after credit note
test: cover Day-60 settlement split
docs: update demo script
chore: bump dependencies
```

## Before opening a pull request

- [ ] Code builds and runs locally
- [ ] Tests pass (rules engine changes must include tests)
- [ ] No secrets, API keys, `.env` files or real taxpayer data committed
- [ ] Simulated screens show the "SIMULATION" badge
- [ ] Branch is up to date with `develop`

## Daily routine

```bash
git checkout develop && git pull
git checkout feature/<your-branch>
git merge develop          # keep your branch current
# ...work...
git add -A && git commit -m "feat: ..."
git push
```
