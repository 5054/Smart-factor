import 'package:flutter/material.dart';

import 'core/api/api_client.dart';
import 'core/config.dart';
import 'core/theme.dart';
import 'features/auth/data/auth_api.dart';
import 'features/auth/data/auth_controller.dart';
import 'features/auth/data/http_auth_api.dart';
import 'features/auth/data/mock_auth_api.dart';
import 'features/auth/data/token_store.dart';
import 'features/auth/presentation/login_screen.dart';
import 'features/auth/presentation/signup_email_screen.dart';
import 'features/home/role_home.dart';

void main() {
  final AuthApi api = AppConfig.useMockAuth
      ? MockAuthApi()
      : HttpAuthApi(ApiClient(baseUrl: AppConfig.apiBaseUrl, timeout: AppConfig.apiTimeout));
  final TokenStore store = AppConfig.useMockAuth ? MemoryTokenStore() : SecureTokenStore();
  runApp(SmartFactorApp(auth: AuthController(api: api, store: store)..restore()));
}

class SmartFactorApp extends StatelessWidget {
  const SmartFactorApp({super.key, required this.auth});

  final AuthController auth;

  @override
  Widget build(BuildContext context) {
    return AuthScope(
      controller: auth,
      child: MaterialApp(
        title: 'Smart-Factor',
        debugShowCheckedModeBanner: false,
        theme: buildAppTheme(),
        home: const AuthGate(),
      ),
    );
  }
}

/// The first route. Shows the role's home when signed in; otherwise sign-up,
/// or the login screen if this person has signed in before on this run.
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  bool _wasSignedIn = false;

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);
    switch (auth.status) {
      case AuthStatus.restoring:
        return const Scaffold(body: Center(child: CircularProgressIndicator()));
      case AuthStatus.signedIn:
        _wasSignedIn = true;
        return RoleHome(key: ValueKey(auth.session!.user.id), session: auth.session!);
      case AuthStatus.signedOut:
        return _wasSignedIn ? const LoginScreen(notice: "You're signed out.") : const SignupEmailScreen();
    }
  }
}
