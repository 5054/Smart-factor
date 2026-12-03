/// Roles a signed-in user can hold. A user may hold more than one.
enum AppRole {
  supplier,
  buyer,
  zraOfficer,
  admin;

  String get label {
    switch (this) {
      case AppRole.supplier:
        return 'Supplier';
      case AppRole.buyer:
        return 'Buyer';
      case AppRole.zraOfficer:
        return 'ZRA officer';
      case AppRole.admin:
        return 'Admin';
    }
  }
}
