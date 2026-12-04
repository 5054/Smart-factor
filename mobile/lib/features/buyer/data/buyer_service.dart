import 'buyer_invoice.dart';

/// Buyer operations the UI depends on (Module 2).
///
/// [HttpBuyerService] uses the Smart-Factor API (slices 2 and 3);
/// [MockBuyerService] works without a backend (`USE_MOCK_AUTH=true`).
///
/// Who the buyer is, and who made a decision, come from the signed-in
/// session on the server, never from the app (backend-design rule 1, gap G6).
abstract class BuyerService {
  /// Verified invoices addressed to the signed-in buyer, newest first.
  Future<List<BuyerInvoice>> invoices();

  /// Buyer confirms the goods or services were delivered.
  Future<BuyerInvoice> confirmDelivery(String markId);

  /// Buyer commits to pay the ZRA total on the due date.
  /// Only allowed after delivery is confirmed.
  Future<BuyerInvoice> commitToPay(String markId);

  /// Buyer disputes the invoice. Financing is then blocked.
  Future<BuyerInvoice> dispute(String markId, {required String reason});

  /// Buyer sends the supplier a question.
  Future<BuyerInvoice> askQuestion(String markId, {required String question});
}

/// A refusal or failure, with a message that is safe to show to the user.
class BuyerException implements Exception {
  BuyerException(this.message, {this.code});
  final String message;

  /// The API's error code (e.g. `ALREADY_COMMITTED`), when there is one.
  final String? code;

  @override
  String toString() => message;
}
