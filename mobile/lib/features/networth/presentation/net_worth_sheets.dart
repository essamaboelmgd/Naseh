import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../goals/presentation/goal_style.dart' show dayMonth;
import '../../wealth/presentation/holding_sheet.dart';
import '../../wealth/presentation/wealth_style.dart';
import '../../wealth/presentation/wealth_widgets.dart';
import '../../../core/localization/app_language.dart';

Map<NetWorthRange, String> get _rangeLabels => {
  NetWorthRange.month: tr('شهر', 'Month'),
  NetWorthRange.quarter: tr('3 شهور', '3 months'),
  NetWorthRange.half: tr('6 شهور', '6 months'),
  NetWorthRange.year: tr('سنة', 'Year'),
  NetWorthRange.all: tr('الكل', 'All'),
};

Future<void> showRangeSheet(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  useRootNavigator: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => const _RangeSheet(),
);

class _RangeSheet extends ConsumerWidget {
  const _RangeSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selected = ref.watch(netWorthRangeProvider);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SheetHeader(
          title: 'المدة',
          subtitle: 'التغيير والرسم بيتحسبوا على المدة دي.',
          onClose: () => Navigator.pop(context),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final entry in _rangeLabels.entries)
                NasehChip(
                  label: entry.value,
                  selected: entry.key == selected,
                  onTap: () {
                    ref.read(netWorthRangeProvider.notifier).select(entry.key);
                    Navigator.pop(context);
                  },
                ),
            ],
          ),
        ),
      ],
    );
  }
}

Future<void> showLiabilitiesSheet(
  BuildContext context, {
  required List<Liability> items,
  required int total,
  required String currency,
}) => showModalBottomSheet<void>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) =>
      _LiabilitiesSheet(items: items, total: total, currency: currency),
);

String _liabilityKind(LiabilityKind kind) => switch (kind) {
  LiabilityKind.creditCard => tr('كارت ائتمان', 'Credit card'),
  LiabilityKind.overdraft => tr('رصيد بالسالب', 'Overdrawn balance'),
  LiabilityKind.debt => tr('دين', 'Debt'),
  LiabilityKind.installment => tr('أقساط', 'Installments'),
};

String _liabilityDetail(Liability item) {
  final remaining = item.remainingCount;
  return joinDetails([
    _liabilityKind(item.kind),
    if (item.last4 != null) '*** ${item.last4}',
    if (item.personName != null) item.personName!,
    if (item.paidCount != null && item.totalCount != null)
      tr(
        'دفعت ${item.paidCount} من ${item.totalCount}',
        'Paid ${item.paidCount} of ${item.totalCount}',
      ),
    if (remaining != null)
      tr(
        'فاضل ${installmentCount(remaining)}',
        '${installmentCount(remaining)} left',
      ),
    if (item.dueDate != null)
      tr('ميعاده ${dayMonth(item.dueDate!)}', 'due ${dayMonth(item.dueDate!)}'),
  ]);
}

class _LiabilitiesSheet extends StatelessWidget {
  const _LiabilitiesSheet({
    required this.items,
    required this.total,
    required this.currency,
  });

  final List<Liability> items;
  final int total;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SheetHeader(
          title: 'عليك',
          subtitle: tr(
            'الإجمالي ${formatMoney(total, currency: currency)}',
            'Total ${formatMoney(total, currency: currency)}',
          ),
          onClose: () => Navigator.pop(context),
        ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
            children: [
              RowsPanel(
                children: [
                  for (final item in items)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 11),
                      child: Row(
                        spacing: 12,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(item.name, style: NasehType.bodyStrong),
                                Text(
                                  _liabilityDetail(item),
                                  style: NasehType.caption.copyWith(
                                    color: NasehPalette.of(context).muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '− ${formatAmount(item.amount)}',
                            textDirection: TextDirection.ltr,
                            style: NasehType.bodyStrong.copyWith(
                              color: context.tone(NasehColors.danger500),
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Real estate and other assets kept by hand, which the investments screen
/// leaves out.
Future<void> showManualAssetsSheet(BuildContext context) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => const _ManualAssetsSheet(),
    );

class _ManualAssetsSheet extends ConsumerWidget {
  const _ManualAssetsSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(manualAssetsProvider);
    final list = async.value;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SheetHeader(
          title: 'عقارات وأصول تانية',
          subtitle: list == null ? null : assetCount(list.holdings.length),
          onClose: () => Navigator.pop(context),
        ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
            children: [
              if (list == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(manualAssetsProvider),
                )
              else if (list.holdings.isEmpty)
                const EmptyState(
                  icon: Lucide.home,
                  title: 'مفيش عقارات أو أصول تانية',
                  body: 'ضيف عقار أو عربية أو أي حاجة تملكها بقيمتها.',
                )
              else
                RowsPanel(
                  children: [
                    for (final holding in list.holdings)
                      HoldingRow(
                        holding: holding,
                        onTap: () => showHoldingSheet(context, holding.id),
                      ),
                  ],
                ),
            ],
          ),
        ),
      ],
    );
  }
}
