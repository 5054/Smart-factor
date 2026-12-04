import 'package:flutter/material.dart';

import '../../core/roles.dart';
import '../admin/presentation/admin_home.dart';
import '../auth/data/auth_models.dart';
import '../buyer/data/mock_buyer_service.dart';
import '../buyer/presentation/buyer_home.dart';
import '../supplier/presentation/supplier_home.dart';
import 'account_button.dart';

/// Opens the home screen for the role in the session (docs/flows.md, "Login").
class RoleHome extends StatelessWidget {
  const RoleHome({super.key, required this.session});

  final Session session;

  // Buyer invoices are still simulated (Module 2); one service per app run keeps decisions.
  static final _buyerService = MockBuyerService();

  @override
  Widget build(BuildContext context) {
    final profile = session.profile;
    return switch (profile.user.role) {
      AppRole.supplier => SupplierHome(profile: profile),
      AppRole.buyer => BuyerHome(
          service: _buyerService,
          buyerTpin: profile.business?.tpin ?? '',
          buyerName: profile.business?.name ?? 'Buyer',
          actions: const [AccountButton()],
        ),
      AppRole.zamtelAdmin || AppRole.zraAdmin => AdminHome(profile: profile),
    };
  }
}
