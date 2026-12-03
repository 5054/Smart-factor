/// App-wide configuration.
///
/// Values come from `--dart-define` at build/run time so no secrets live in Git.
/// Example:
///   flutter run --dart-define=USE_MOCK_AUTH=true
class AppConfig {
  AppConfig._();

  /// When true, the app uses the in-memory mock auth service (no backend needed).
  static const bool useMockAuth =
      bool.fromEnvironment('USE_MOCK_AUTH', defaultValue: true);

  /// Base URL of the backend. Empty until the Supabase project exists.
  static const String apiBaseUrl =
      String.fromEnvironment('API_BASE_URL', defaultValue: '');

  /// OTP code accepted by the mock service. Development only.
  static const String mockOtpCode = '123456';
}
