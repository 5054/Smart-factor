import '../../../core/config.dart';
import '../../../core/roles.dart';
import 'auth_service.dart';

/// In-memory auth service for development. Stores nothing permanently.
class MockAuthService implements AuthService {
  final Map<String, String> _pins = {};
  final Set<String> _otpSent = {};

  @override
  Future<void> requestOtp(String phone) async {
    if (!_isValidPhone(phone)) {
      throw AuthException('Enter a valid Zambian number, e.g. 0977123456.');
    }
    _otpSent.add(phone);
  }

  @override
  Future<AppUser> verifyOtp(String phone, String code) async {
    if (!_otpSent.contains(phone)) {
      throw AuthException('Request a code first.');
    }
    if (code != AppConfig.mockOtpCode) {
      throw AuthException('That code is wrong. Try again.');
    }
    _otpSent.remove(phone);
    return AppUser(
      id: 'mock-$phone',
      phone: phone,
      roles: {AppRole.supplier},
    );
  }

  @override
  Future<void> setPin(String phone, String pin) async {
    if (!RegExp(r'^\d{4}$').hasMatch(pin)) {
      throw AuthException('PIN must be 4 digits.');
    }
    _pins[phone] = pin;
  }

  @override
  Future<AppUser> loginWithPin(String phone, String pin) async {
    if (_pins[phone] != pin) {
      throw AuthException('Phone or PIN is wrong.');
    }
    return AppUser(
      id: 'mock-$phone',
      phone: phone,
      roles: {AppRole.supplier},
    );
  }

  /// Zambian mobile numbers: 10 digits starting with 0 (e.g. 0977123456).
  bool _isValidPhone(String phone) => RegExp(r'^0\d{9}$').hasMatch(phone);
}
