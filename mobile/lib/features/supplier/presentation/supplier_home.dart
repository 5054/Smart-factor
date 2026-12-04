import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/widgets/app_banner.dart';
import '../../../core/widgets/simulation.dart';
import '../../auth/data/auth_models.dart';
import '../../home/account_button.dart';

/// Supplier home (docs/ui-mockup.html, "Dashboard"): the two wallets kept
/// visibly separate, then the invoices. Wallets and invoices have no API yet,
/// so this shows the empty state a new supplier sees.
class SupplierHome extends StatefulWidget {
  const SupplierHome({super.key, required this.profile});

  final Profile profile;

  @override
  State<SupplierHome> createState() => _SupplierHomeState();
}

class _SupplierHomeState extends State<SupplierHome> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final business = widget.profile.business;
    final pages = [
      _HomeTab(business: business),
      const _ComingSoon(icon: Icons.receipt_long, title: 'Invoices', text: 'Every Smart Invoice you add, with its state.'),
      const _ComingSoon(
          icon: Icons.account_balance_wallet_outlined,
          title: 'Wallets',
          text: 'Operating and VAT wallet history, with a reference for every movement.'),
      const _ComingSoon(
          icon: Icons.chat_bubble_outline,
          title: 'Assistant',
          text: 'Ask about an invoice, your wallets or your next VAT return.'),
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(business?.name ?? 'Supplier'),
        actions: const [SimulationAction(), AccountButton()],
      ),
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long), label: 'Invoices'),
          NavigationDestination(
              icon: Icon(Icons.account_balance_wallet_outlined),
              selectedIcon: Icon(Icons.account_balance_wallet),
              label: 'Wallets'),
          NavigationDestination(icon: Icon(Icons.chat_bubble_outline), selectedIcon: Icon(Icons.chat_bubble), label: 'Assistant'),
        ],
      ),
    );
  }
}

class _HomeTab extends StatelessWidget {
  const _HomeTab({required this.business});

  final Business? business;

  @override
  Widget build(BuildContext context) {
    final b = business;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (b != null && !b.isVerified) ...[
          AppBanner(
            kind: BannerKind.warn,
            child: Text.rich(TextSpan(children: [
              const TextSpan(text: 'Your account is '),
              const TextSpan(text: 'Pending review', style: TextStyle(fontWeight: FontWeight.w700)),
              const TextSpan(
                  text: ' until a ZRA-Admin checks your TPIN. You can add invoices, but not request financing.'),
            ])),
          ),
          const SizedBox(height: 12),
        ] else if (b != null && !b.isCompliant) ...[
          AppBanner.text(
            "ZRA lists your business as non-compliant, so you can't request new financing. "
            'Contact ZRA to resolve it.',
            kind: BannerKind.bad,
          ),
          const SizedBox(height: 12),
        ],
        const Row(
          children: [
            Expanded(
              child: _WalletCard(
                title: 'Operating wallet',
                caption: 'Zamtel Money',
                colors: [AppColors.teal, AppColors.tealDark],
              ),
            ),
            SizedBox(width: 8),
            Expanded(
              child: _WalletCard(
                title: 'VAT wallet',
                caption: 'Restricted · tax only',
                colors: [Color(0xFF455A64), Color(0xFF263238)],
                locked: true,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        AppBanner.text(
          'Your wallets open with your first advance. The VAT wallet holds an allocation; '
          'what you owe is set by your VAT return.',
          kind: BannerKind.info,
          icon: Icons.event_outlined,
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            const Expanded(child: Text('Invoices', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15))),
            FilledButton.icon(
              style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8)),
              onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Adding invoices comes in the next release.')),
              ),
              icon: const Icon(Icons.add, size: 18),
              label: const Text('Add invoice'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
          decoration: BoxDecoration(
            border: Border.all(color: AppColors.line),
            borderRadius: BorderRadius.circular(12),
          ),
          child: const Column(
            children: [
              Icon(Icons.receipt_long, size: 36, color: AppColors.muted),
              SizedBox(height: 8),
              Text('No invoices yet', style: TextStyle(fontWeight: FontWeight.w600)),
              SizedBox(height: 4),
              Text(
                'Add a ZRA Smart Invoice by QR code or Mark ID. Once your buyer confirms it, you can get paid early.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.muted, fontSize: 13),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Operating (teal) and restricted VAT (slate + lock) wallets, always visually separate.
class _WalletCard extends StatelessWidget {
  const _WalletCard({required this.title, required this.caption, required this.colors, this.locked = false});

  final String title;
  final String caption;
  final List<Color> colors;
  final bool locked;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        gradient: LinearGradient(colors: colors, begin: Alignment.topLeft, end: Alignment.bottomRight),
      ),
      child: DefaultTextStyle(
        style: const TextStyle(color: Colors.white),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Flexible(child: Text(title, style: const TextStyle(fontSize: 12, color: Colors.white70))),
              if (locked) const Padding(padding: EdgeInsets.only(left: 4), child: Icon(Icons.lock, size: 12, color: Colors.white70)),
            ]),
            const SizedBox(height: 4),
            const Text('Not open yet', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(caption, style: const TextStyle(fontSize: 11, color: Colors.white70)),
          ],
        ),
      ),
    );
  }
}

class _ComingSoon extends StatelessWidget {
  const _ComingSoon({required this.icon, required this.title, required this.text});

  final IconData icon;
  final String title;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 40, color: AppColors.muted),
            const SizedBox(height: 10),
            Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Text(text, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 6),
            const Text('Coming in a later release.', style: TextStyle(color: AppColors.muted, fontSize: 12)),
          ],
        ),
      ),
    );
  }
}
