import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../../core/localization/app_language.dart';

final _date = DateFormat('d MMMM', 'ar_EG');

String _shortDay(DateTime moment, DateTime now) {
  final day = DateUtils.dateOnly(moment.toLocal());
  final today = DateUtils.dateOnly(now);
  if (day == today) return tr('النهارده', 'Today');
  if (day == DateTime(today.year, today.month, today.day - 1)) {
    return tr('أمس', 'Yesterday');
  }
  return _date.format(day);
}

class TransactionTile extends StatelessWidget {
  const TransactionTile({
    super.key,
    required this.transaction,
    this.accountId,
    this.now,
  });

  final Transaction transaction;

  /// Set on an account's own list, so transfers read from that account's side.
  final String? accountId;

  /// Which day counts as today on an account's list.
  final DateTime? now;

  /// An account's own list shows the day, as its account is already known.
  /// Each part is isolated so Latin names never pull a neighbour's text along.
  String get _subtitle => [
    if (transaction.type != TransactionType.transfer)
      ?transaction.category?.name,
    if (accountId == null) ...[
      transaction.account.name,
      formatTime(transaction.occurredAt),
    ] else
      _shortDay(transaction.occurredAt, now ?? DateTime.now()),
  ].map((part) => '\u2068$part\u2069').join(' · ');

  @override
  Widget build(BuildContext context) {
    final flag = switch (transaction.type) {
      TransactionType.refund => tr('استرجاع', 'Refund'),
      _ when transaction.isDebt => tr('دين', 'Debt'),
      _ when transaction.refundedAmount > 0 =>
        transaction.refundable > 0
            ? tr('اترجع جزء', 'Partially refunded')
            : tr('اترجع كله', 'Fully refunded'),
      _ => null,
    };

    return InkWell(
      onTap: () => context.push('/transactions/${transaction.id}'),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            transactionBadge(transaction),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 2,
                children: [
                  Text(
                    transactionTitle(transaction),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.bodyStrong,
                  ),
                  Text(
                    _subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                MoneyText(
                  transaction.signedAmount(accountId: accountId),
                  currency: transaction.currency,
                  signed: true,
                  color: transaction.type == TransactionType.transfer
                      ? NasehPalette.of(context).muted
                      : null,
                ),
                if (flag != null)
                  Text(
                    flag,
                    style: NasehType.micro.copyWith(
                      color: context.tone(NasehColors.brand600),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
