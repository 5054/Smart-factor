# Contributing

## Rules everyone follows

- **Never push directly to `main`.** It is protected; pushes will be rejected.
- Work on your own module branch (see the README). For a bug fix, branch from `main` as `fix/<module>-<short-name>`.
- Every change reaches `main` through a pull request. It is merged only after the team leader approves it and Rhoda has tested it.
- Changes to `docs/api-contract.md` or `docs/requirements/` need review from every module owner; the PR bot mentions them automatically.
- No video files in Git; share recordings through the team Google Drive folder.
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
- [ ] Branch is up to date with `main`

## Daily routine

```bash
git checkout feature/<your-branch>
git fetch origin
git merge origin/main      # keep your branch current, especially after the bot announces a merge
# ...work...
git add -A && git commit -m "feat: ..."
git push
```

When a feature is ready, open a pull request from your branch into `main`. The PR bot mentions the reviewers and tester for you.
