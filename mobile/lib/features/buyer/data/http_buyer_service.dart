import '../../../core/api/api_client.dart';
import 'buyer_invoice.dart';
import 'buyer_service.dart';

/// [BuyerService] against the Smart-Factor API (api/README.md, slices 2 and 3).
///
/// [accessToken] is [AuthController.accessToken]: it refreshes the session
/// when the access token is about to expire.
class HttpBuyerService implements BuyerService {
  HttpBuyerService(this._client, {required Future<String> Function() accessToken}) : _token = accessToken;

  final ApiClient _client;
  final Future<String> Function() _token;

  /// The API returns at most 100 per page; a buyer's list is read to the end.
  static const _pageSize = 100;

  @override
  Future<List<BuyerInvoice>> invoices() => _call(() async {
        final all = <BuyerInvoice>[];
        String? cursor;
        do {
          final query = 'limit=$_pageSize${cursor == null ? '' : '&cursor=${Uri.encodeQueryComponent(cursor)}'}';
          final page = await _client.get('/invoices?$query', bearer: await _token());
          all.addAll((page['items'] as List).cast<Map<String, dynamic>>().map(BuyerInvoice.fromApi));
          cursor = page['next_cursor'] as String?;
        } while (cursor != null);
        return all;
      });

  @override
  Future<BuyerInvoice> confirmDelivery(String markId) =>
      _decide(markId, {'decision': 'confirmed', 'delivery_confirmed': true});

  @override
  Future<BuyerInvoice> dispute(String markId, {required String reason}) =>
      _decide(markId, {'decision': 'disputed', 'reason': reason.trim()});

  @override
  Future<BuyerInvoice> askQuestion(String markId, {required String question}) =>
      _decide(markId, {'decision': 'clarification_requested', 'reason': question.trim()});

  /// The due date is left out, so the API uses the one on the ZRA invoice.
  @override
  Future<BuyerInvoice> commitToPay(String markId) => _call(() async => BuyerInvoice.fromApi(
      await _client.post('/invoices/${Uri.encodeComponent(markId)}/commitment', bearer: await _token(), body: {})));

  Future<BuyerInvoice> _decide(String markId, Map<String, dynamic> body) => _call(() async => BuyerInvoice.fromApi(
      await _client.post('/invoices/${Uri.encodeComponent(markId)}/decision', bearer: await _token(), body: body)));

  /// API errors already carry a plain-language message; screens show it as is.
  Future<T> _call<T>(Future<T> Function() request) async {
    try {
      return await request();
    } on ApiException catch (e) {
      throw BuyerException(e.message, code: e.code);
    }
  }
}
