import '../../../core/roles.dart';

/// A signed-in user.
class AppUser {
  const AppUser({
    required this.id,
    required this.phone,
    required this.roles,
  });

  final String id;
  final String phone;
  final Set<AppRole> roles;
}

/// Auth operations the UI depends on. The real implementation will call
/// Supabase (phone OTP); [MockAuthService] is used until then.
abstract class AuthService {
  /// Sends a one-time code to [phone]. Throws [AuthException] on failure.
  Future<void> requestOtp(String phone);

  /// Checks the OTP. Returns the user on success, otherwise throws [AuthException].
  Future<AppUser> verifyOtp(String phone, String code);

  /// Sets or replaces the 4-digit PIN for the signed-in user.
  Future<void> setPin(String phone, String pin);

  /// Signs in with phone + PIN.
  Future<AppUser> loginWithPin(String phone, String pin);
}

class AuthException implements Exception {
  AuthException(this.message);
  final String message;

  @override
  String toString() => message;
}
