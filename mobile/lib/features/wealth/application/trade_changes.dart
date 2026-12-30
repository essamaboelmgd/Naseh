import '../../../core/network/api_client.dart' show Json;
import '../../finance/data/wealth_models.dart';
import 'holding_form.dart';

/// Only what the edit of a trade changed, as the server takes it.
Json tradeChanges(TradeForm form, Trade original, {required DateTime date}) {
  final quantity = parseQuantity(form.quantity, decimals: form.decimals)!;
  final amount = parseCost(form.amount)!;
  final total = form.amountMode == CostMode.total;
  final moreOrLess = double.parse(quantity) != double.parse(original.quantity);
  return {
    if (moreOrLess) 'quantity': quantity,
    if (total && amount != original.amount) 'totalAmount': amount,
    // The server keeps the old total unless the price comes with the quantity.
    // A gift has no price, and stays at nothing by not sending one.
    if (!total && amount > 0 && (moreOrLess || amount != original.unitPrice))
      'unitPrice': amount,
    if (form.accountId != original.accountId) 'accountId': form.accountId,
    if (!date.isAtSameMomentAs(original.occurredAt))
      'occurredAt': date.toUtc().toIso8601String(),
  };
}
