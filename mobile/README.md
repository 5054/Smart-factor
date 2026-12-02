# Smart-Factor mobile app (Flutter)

Module 1 (owner: George): authentication, users and supplier shell.

## Status

- Phone entry, OTP and PIN screens, using an in-memory mock service
- Supplier home placeholder
- Unit tests for the mock auth rules

Not yet built: Supabase auth, roles from the database, supplier dashboard,
invoice submission and QR capture.

## Run it

Requires Flutter (stable) and Dart 3.4 or newer.

```bash
cd mobile
flutter pub get
flutter test
flutter run
```

The app uses the mock auth service by default (`USE_MOCK_AUTH=true`). For
development the OTP code is `123456`. It only works with the mock service,
which is never used in release builds.

## Configuration

Settings come from `--dart-define` flags, never from committed files.
See `lib/core/config.dart`. Real keys go in a local `.env` (ignored by Git);
`.env.example` will list the variable names once Supabase is set up.
