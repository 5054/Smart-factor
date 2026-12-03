import 'package:flutter_test/flutter_test.dart';
import 'package:smart_factor/core/config.dart';
import 'package:smart_factor/features/auth/data/auth_service.dart';
import 'package:smart_factor/features/auth/data/mock_auth_service.dart';

void main() {
  group('MockAuthService', () {
    late MockAuthService auth;

    setUp(() => auth = MockAuthService());

    test('rejects a phone number that is not Zambian format', () async {
      await expectLater(
        auth.requestOtp('12345'),
        throwsA(isA<AuthException>()),
      );
    });

    test('accepts a valid number and the mock code', () async {
      await auth.requestOtp('0977123456');
      final user = await auth.verifyOtp('0977123456', AppConfig.mockOtpCode);
      expect(user.phone, '0977123456');
    });

    test('refuses a wrong OTP code', () async {
      await auth.requestOtp('0977123456');
      await expectLater(
        auth.verifyOtp('0977123456', '000000'),
        throwsA(isA<AuthException>()),
      );
    });

    test('PIN must be exactly 4 digits', () async {
      await expectLater(
        auth.setPin('0977123456', '12'),
        throwsA(isA<AuthException>()),
      );
    });

    test('logs in with the saved PIN', () async {
      await auth.setPin('0977123456', '4821');
      final user = await auth.loginWithPin('0977123456', '4821');
      expect(user.phone, '0977123456');
    });
  });
}
