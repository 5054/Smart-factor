import 'buyer_invoice.dart';

/// Buyer operations the UI depends on (Module 2).
///
/// The real implementation will use Supabase and the mock ZRA service;
/// [MockBuyerService] is used until then.
abstract class BuyerService {
  /// Invoices sent to the buyer with [buyerTpin], newest first.
  Future<List<BuyerInvoice>> invoicesFor(String buyerTpin);

  /// Buyer confirms the goods or services were delivered.
  ///
  /// Throws [BuyerException] if [buyerTpin] is not the invoice's buyer.
  Future<BuyerInvoice> confirmDelivery(
    String markId, {
    required String buyerTpin,
    required String decidedBy,
  });

  /// Buyer commits to pay the full amount on the due date.
  /// Only allowed after delivery is confirmed.
  Future<BuyerInvoice> commitToPay(
    String markId, {
    required String buyerTpin,
    required String decidedBy,
  });

  /// Buyer disputes the invoice. Financing is then blocked.
  Future<BuyerInvoice> dispute(
    String markId, {
    required String buyerTpin,
    required String decidedBy,
    required String reason,
  });

  /// Buyer sends the supplier a question.
  Future<BuyerInvoice> askQuestion(
    String markId, {
    required String buyerTpin,
    required String decidedBy,
    required String question,
  });
}

class BuyerException implements Exception {
  BuyerException(this.message);
  final String message;

  @override
  String toString() => message;
}
