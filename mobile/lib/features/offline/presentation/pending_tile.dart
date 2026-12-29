import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../data/transaction_drafts.dart';
import 'outbox_text.dart';
import '../../../core/localization/app_language.dart';

/// One transaction still on the phone, named from the lists already loaded.
class PendingTile extends ConsumerWidget {
  const PendingTile({super.key, required this.draft});

  final TransactionDraft draft;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final palette = NasehPalette.of(context);
    final body = draft.transaction;
    final accounts = ref.watch(accountsProvider).value?.accounts ?? const [];
    final categories = ref.watch(categoriesProvider).value ?? const [];
    final account = accounts
        .where((account) => account.id == body['accountId'])
        .firstOrNull;
    final target = accounts
        .where((account) => account.id == body['toAccountId'])
        .firstOrNull;
    final category = categories
        .where((category) => category.id == body['categoryId'])
        .firstOrNull;

    final type = body['type'];
    final amount = body['amount'] as int? ?? 0;
    final typed = body['title'] as String?;
    final title = typed != null && typed.isNotEmpty
        ? typed
        : category?.ref.name ??
              nasehTranslate(context, switch (type) {
                'INCOME' => tr('دخل', 'Income'),
                'TRANSFER' => tr('تحويل', 'Transfer'),
                _ => tr('مصروف', 'Expense'),
              });
    final occurredAt = DateTime.tryParse(body['occurredAt'] as String? ?? '');
    final arrow = Directionality.of(context) == TextDirection.rtl ? '←' : '→';
    final details = joinDetails([
      if (account != null)
        target == null ? account.name : '${account.name} $arrow ${target.name}',
      if (occurredAt != null) savedAtLabel(context, occurredAt),
    ]);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: palette.soft,
              shape: BoxShape.circle,
            ),
            child: LucideIcon(Lucide.clock, size: 18, color: palette.muted),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 2,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.bodyStrong,
                ),
                Text(
                  details,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.caption.copyWith(color: palette.muted),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          MoneyText(
            type == 'EXPENSE' ? -amount : amount,
            currency: account?.currency ?? 'EGP',
            signed: type != 'TRANSFER',
            color: type == 'TRANSFER' ? palette.muted : null,
          ),
        ],
      ),
    );
  }
}
