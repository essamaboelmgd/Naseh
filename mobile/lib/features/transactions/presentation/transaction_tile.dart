import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;

import '../../../core/theme/tokens.g.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';

String _subtitle(Transaction transaction) {
  final time = DateFormat.jm('ar_EG').format(transaction.occurredAt.toLocal());
  final parts = [
    if (transaction.type == TransactionType.transfer)
      '${transaction.account.name} ← ${transaction.toAccount?.name ?? ''}'
    else
      transaction.account.name,
    time,
  ];
  return parts.join(' · ');
}

class TransactionTile extends StatelessWidget {
  const TransactionTile({super.key, required this.transaction, this.accountId});

  final Transaction transaction;

  /// Set on an account's own list, so transfers read from that account's side.
  final String? accountId;

  @override
  Widget build(BuildContext context) {
    final amount = transaction.signedAmount(accountId: accountId);
    final flag = switch (transaction.type) {
      TransactionType.refund => 'استرجاع',
      _ when transaction.isDebt => 'دين',
      _ when transaction.refundedAmount > 0 => 'اترجع جزء',
      _ => null,
    };

    return InkWell(
      onTap: () => context.push('/transactions/${transaction.id}'),
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
        child: Row(
          children: [
            transactionBadge(transaction),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    transactionTitle(transaction),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehTextStyles.bodyStrong,
                  ),
                  Text(
                    _subtitle(transaction),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                MoneyText(amount, currency: transaction.currency, signed: true),
                if (flag != null)
                  Text(
                    flag,
                    style: NasehTextStyles.micro.copyWith(
                      color: NasehColors.brand600,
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
