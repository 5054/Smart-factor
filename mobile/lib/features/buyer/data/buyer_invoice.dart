/// Where the buyer's decision on an invoice stands.
enum BuyerDecision {
  /// Waiting for the buyer.
  pending,

  /// Buyer confirmed delivery but has not yet committed to pay.
  deliveryConfirmed,

  /// Buyer confirmed delivery and committed to pay on the due date.
  committed,

  /// Buyer disputed the invoice. Financing is blocked.
  disputed,

  /// Buyer asked the supplier a question. Still waiting for a decision.
  questioned;

  String get label {
    switch (this) {
      case BuyerDecision.pending:
        return 'Waiting for you';
      case BuyerDecision.deliveryConfirmed:
        return 'Delivery confirmed';
      case BuyerDecision.committed:
        return 'Committed to pay';
      case BuyerDecision.disputed:
        return 'Disputed';
      case BuyerDecision.questioned:
        return 'Question sent';
    }
  }

  /// True while the buyer still needs to act.
  bool get needsAction =>
      this == BuyerDecision.pending ||
      this == BuyerDecision.deliveryConfirmed ||
      this == BuyerDecision.questioned;
}

/// A verified Smart Invoice as the buyer sees it.
///
/// Fields follow docs/api-contract.md. Amounts are decimal strings
/// (e.g. "116000.00"); screens never recalculate them.
class BuyerInvoice {
  const BuyerInvoice({
    required this.markId,
    required this.invoiceNumber,
    required this.supplierTpin,
    required this.supplierName,
    required this.buyerTpin,
    required this.buyerName,
    required this.issueDate,
    required this.dueDate,
    required this.netAmount,
    required this.vatAmount,
    required this.grossAmount,
    this.decision = BuyerDecision.pending,
    this.decidedBy,
    this.decidedAt,
    this.note,
  });

  final String markId;
  final String invoiceNumber;
  final String supplierTpin;
  final String supplierName;
  final String buyerTpin;
  final String buyerName;
  final String issueDate; // yyyy-mm-dd
  final String dueDate; // yyyy-mm-dd
  final String netAmount;
  final String vatAmount;
  final String grossAmount;

  final BuyerDecision decision;

  /// Who made the last decision (recorded for the audit log).
  final String? decidedBy;

  /// When the last decision was made.
  final DateTime? decidedAt;

  /// Dispute reason or question text.
  final String? note;

  BuyerInvoice withDecision(
    BuyerDecision decision, {
    required String decidedBy,
    required DateTime decidedAt,
    String? note,
  }) {
    return BuyerInvoice(
      markId: markId,
      invoiceNumber: invoiceNumber,
      supplierTpin: supplierTpin,
      supplierName: supplierName,
      buyerTpin: buyerTpin,
      buyerName: buyerName,
      issueDate: issueDate,
      dueDate: dueDate,
      netAmount: netAmount,
      vatAmount: vatAmount,
      grossAmount: grossAmount,
      decision: decision,
      decidedBy: decidedBy,
      decidedAt: decidedAt,
      note: note ?? this.note,
    );
  }
}

/// "116000.00" -> "K116,000.00". Formatting only; no arithmetic.
String formatKwacha(String amount) {
  final parts = amount.split('.');
  final whole = parts[0];
  final buffer = StringBuffer();
  for (var i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) buffer.write(',');
    buffer.write(whole[i]);
  }
  final cents = parts.length > 1 ? '.${parts[1]}' : '';
  return 'K$buffer$cents';
}

/// "2027-01-31" -> "31 Jan 2027".
String formatDate(String isoDate) {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  final d = DateTime.parse(isoDate);
  return '${d.day} ${months[d.month - 1]} ${d.year}';
}
