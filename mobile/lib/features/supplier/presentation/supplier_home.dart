import 'package:flutter/material.dart';

/// Placeholder supplier dashboard. Invoice submission and QR capture come next.
class SupplierHome extends StatelessWidget {
  const SupplierHome({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Supplier')),
      body: const Center(child: Text('Signed in as a supplier.')),
    );
  }
}
