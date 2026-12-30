import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_widgets.dart';

class DebtPayments extends StatelessWidget {
  const DebtPayments({
    super.key,
    required this.payments,
    required this.currency,
    required this.onDelete,
    required this.onEdit,
  });

  final List<DebtPayment> payments;
  final String currency;
  final ValueChanged<DebtPayment> onDelete;
  final ValueChanged<DebtPayment> onEdit;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NasehText('السداد', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            if (payments.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: QuietText('لسه ما اتسدّدش حاجة.'),
              )
            else
              for (final payment in payments)
                _Row(
                  payment: payment,
                  currency: currency,
                  onDelete: () => onDelete(payment),
                  onEdit: () => onEdit(payment),
                ),
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({
    required this.payment,
    required this.currency,
    required this.onDelete,
    required this.onEdit,
  });

  final DebtPayment payment;
  final String currency;
  final VoidCallback onDelete;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final transactionId = payment.transactionId;
    final name =
        '${formatAmount(payment.amount)} · ${formatPattern('d MMM', payment.occurredAt.toLocal())}';
    return Dismissible(
      key: ValueKey('payment-${payment.id}'),
      direction: DismissDirection.horizontal,
      confirmDismiss: (_) async {
        onDelete();
        return false;
      },
      background: const _SwipeBackground(),
      child: RowWithActions(
        actions: [
          RowAction(
            icon: Lucide.edit,
            label: '${tr('عدّل السداد', 'Edit payment')} $name',
            onPressed: onEdit,
          ),
          RowAction(
            icon: Lucide.trash,
            label: '${tr('امسح السداد', 'Delete payment')} $name',
            onPressed: onDelete,
          ),
        ],
        child: InkWell(
          onTap: transactionId == null
              ? null
              : () => context.push('/transactions/$transactionId'),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(
              children: [
                const LucideIcon(
                  Lucide.tasks,
                  size: 20,
                  color: NasehColors.brand500,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        formatPattern('d MMM y', payment.occurredAt.toLocal()),
                        style: NasehTextStyles.bodyStrong,
                      ),
                      QuietText(
                        payment.account?.name ??
                            tr('من غير حساب', 'No account'),
                      ),
                    ],
                  ),
                ),
                MoneyText(payment.amount, currency: currency),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SwipeBackground extends StatelessWidget {
  const _SwipeBackground();

  @override
  Widget build(BuildContext context) => Container(
    alignment: AlignmentDirectional.centerEnd,
    padding: const EdgeInsets.symmetric(horizontal: 16),
    color: context.tone(NasehColors.danger50),
    child: LucideIcon(Lucide.trash, color: context.tone(NasehColors.danger500)),
  );
}
