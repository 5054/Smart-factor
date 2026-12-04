# The backend in Docker (one command)

Runs everything the app needs: PostgreSQL, the API, and the SIMULATION mocks (ZRA VSDC, licensed lender, Zamtel Money). Migrations and demo data are applied on every start. Use it when working on the app or for the demo; to work **on** the backend, run the packages directly as their READMEs describe.

```bash
cd docker
cp .env.example .env        # once: then replace every value with your own (never commit .env)
docker compose up --build   # first time, or after pulling backend changes
docker compose up -d        # later: start in the background
docker compose logs -f backend
docker compose down         # stop (data is kept)
docker compose down -v      # stop and wipe the database
```

| What | Where |
| --- | --- |
| API | `http://localhost:4000/api/v1` (Android emulator: `http://10.0.2.2:4000/api/v1`) |
| Mock VSDC · lender · Zamtel | ports 4001 · 4002 · 4003 |
| PostgreSQL | `localhost:5433`, user `smartfactor`, password from `.env` |

Then run the app from `mobile/` on the `frontend` branch: `flutter run` (or with `--dart-define=API_BASE_URL=...` for the emulator).

## How it fits together

| Container | Runs |
| --- | --- |
| `db` | PostgreSQL 16 (data in the `db-data` volume) |
| `backend` | `run-all.mjs`: waits for the database, runs `database` migrations and seed, then starts the three mocks and the API. Logs are prefixed `[api]`, `[vsdc]`, `[lender]`, `[zamtel]`, `[migrate]`, `[seed]`. If one stops, the container stops |

- `AUTH_DEV_CODES=true` by default: sign-up codes come back in API responses (`dev_code`), so screens can be tested without email or SMS. Development only.
- Zamtel's callbacks go to the API inside the container; both use `ZAMTEL_CALLBACK_SECRET` from `.env`.
- PostgreSQL uses port 5433 so it doesn't clash with `database/docker-compose.yml` (5432).
- After pulling backend changes, use `--build` so the image picks them up.
