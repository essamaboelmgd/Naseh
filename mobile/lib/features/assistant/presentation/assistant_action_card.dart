import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/localization/app_language.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../data/assistant_repository.dart';
import '../../../core/format/format.dart';

class AssistantActionCard extends ConsumerWidget {
  const AssistantActionCard({
    super.key,
    required this.action,
    required this.busy,
    required this.discarded,
    required this.onConfirm,
    required this.onEdit,
    required this.onUndo,
  });

  final AssistantAction action;
  final bool busy;
  final bool discarded;
  final VoidCallback onConfirm;
  final VoidCallback onEdit;
  final VoidCallback onUndo;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider).asData?.value.accounts;
    final categories = ref.watch(categoriesProvider).asData?.value;
    final tx = action.transaction;
    final account = accounts?.where((a) => a.id == tx.accountId).firstOrNull;
    final category = categories
        ?.where((c) => c.id == tx.categoryId)
        .firstOrNull;
    final expired = !action.expiresAt.isAfter(DateTime.now());
    final pending = action.status == AssistantActionStatus.pending;
    final title = discarded
        ? tr('المقترح اتلغى', 'Suggestion cancelled')
        : switch (action.status) {
            AssistantActionStatus.pending =>
              expired
                  ? tr('المقترح انتهى وقته', 'This suggestion has expired')
                  : tr('هسجل دي، تمام؟', 'Record this transaction?'),
            AssistantActionStatus.confirmed => tr(
              'اتسجلت العملية',
              'Transaction recorded',
            ),
            AssistantActionStatus.undone => tr(
              'اتلغى تسجيل العملية',
              'Transaction recording undone',
            ),
          };
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NasehPalette.of(context).brandSoft,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(6),
          topRight: Radius.circular(20),
          bottomLeft: Radius.circular(20),
          bottomRight: Radius.circular(20),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 6,
            children: [
              LucideIcon(
                Lucide.check,
                size: 16,
                color: context.tone(NasehColors.brand600),
              ),
              Expanded(
                child: Text(
                  title,
                  style: NasehType.bodyStrong.copyWith(
                    color: NasehPalette.of(context).brandInk,
                  ),
                ),
              ),
            ],
          ),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: NasehPalette.of(context).surface,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 4,
              children: [
                Text(tx.title, style: NasehType.bodyStrong),
                Text(
                  '${tx.type == 'EXPENSE' ? tr('مصروف', 'Expense') : tr('دخل', 'Income')} · ${formatMoney(tx.amount, currency: tx.currency)}',
                  style: NasehType.body,
                ),
                Text(
                  joinDetails([
                    category?.ref.name ??
                        tr('الفئة غير متاحة', 'Category unavailable'),
                    account?.name ??
                        tr('الحساب غير متاح', 'Account unavailable'),
                  ]),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
                Text(
                  formatPattern('yyyy/MM/dd', tx.occurredAt.toLocal()),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          if (pending && !discarded && !expired)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                NasehButton(
                  label: 'سجّل',
                  icon: Lucide.check,
                  size: NasehButtonSize.small,
                  expand: false,
                  loading: busy,
                  onPressed: account == null || category == null
                      ? null
                      : onConfirm,
                ),
                NasehButton(
                  label: 'عدّل',
                  variant: NasehButtonVariant.secondary,
                  size: NasehButtonSize.small,
                  expand: false,
                  onPressed: busy ? null : onEdit,
                ),
              ],
            ),
          if (action.status == AssistantActionStatus.confirmed && !discarded)
            NasehButton(
              label: 'تراجع',
              icon: Lucide.undo,
              variant: NasehButtonVariant.secondary,
              size: NasehButtonSize.small,
              expand: false,
              loading: busy,
              onPressed: onUndo,
            ),
        ],
      ),
    );
  }
}
