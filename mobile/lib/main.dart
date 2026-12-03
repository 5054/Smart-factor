import 'package:flutter/material.dart';

import 'core/config.dart';
import 'features/auth/data/auth_service.dart';
import 'features/auth/data/mock_auth_service.dart';
import 'features/auth/presentation/phone_screen.dart';

void main() {
  runApp(const SmartFactorApp());
}

class SmartFactorApp extends StatelessWidget {
  const SmartFactorApp({super.key});

  @override
  Widget build(BuildContext context) {
    // Until Supabase is set up, every run uses the mock service.
    final AuthService auth = AppConfig.useMockAuth
        ? MockAuthService()
        : throw UnimplementedError('Supabase auth is not set up yet.');

    return MaterialApp(
      title: 'Smart-Factor',
      theme: ThemeData(colorSchemeSeed: Colors.teal, useMaterial3: true),
      home: PhoneScreen(auth: auth),
    );
  }
}
