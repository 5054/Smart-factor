# Contributing

## Who decides what

The **team leader (George, @5054)** decides scope, branch structure, workflow, tooling and the open decisions in the README.

- Want to change the README, this file, anything in `.github/` or `scripts/`, or the branch setup? **Open an issue first** and wait for the team leader's go-ahead. Pull requests that change these without approval will be closed.
- Changes to `docs/api-contract.md` or `docs/requirements/` need the team leader's approval and should be discussed with the module owners they affect.

## Rules everyone follows

- **Never push directly to `main` or `develop`.** Both are protected.
- Work only on your own module branch (see the README).
- Open pull requests into **`develop`**, never into `main`. Only the team leader merges `develop` into `main`.
- A pull request is merged after the team leader approves it and Rhoda has tested it.
- Bug fixes: branch from `develop` as `fix/<module>-<short-name>`, e.g. `fix/buyer-verification-tpin-check`.
- Keep pull requests small (one screen, one endpoint or one rule at a time).
- Resolve every review comment before merge.
- No video files in Git; share recordings through the team Google Drive folder.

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
- [ ] Target branch is `develop`

## Daily routine

```bash
git checkout feature/<your-module>
git fetch origin
git merge origin/develop      # keep your branch current
# ...work...
git add -A && git commit -m "feat: ..."
git push
```

When a feature is ready, open a pull request from your branch into `develop` and request a review from @5054.
