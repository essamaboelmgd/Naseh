import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/widgets/detail_row.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/wealth_models.dart';
import 'wealth_widgets.dart';
import 'holding_form_sheet.dart' show payoutLabels;
import 'wealth_style.dart';
import 'yield_handling_field.dart' show yieldHandlingTitles;

/// The terms of a platform yield product and the next period, exactly as the
/// server worked them out; a figure it did not send is left out.
class YieldProductFacts extends StatelessWidget {
  const YieldProductFacts({
    super.key,
    required this.product,
    required this.holding,
  });

  final YieldProduct product;
  final Holding holding;

  @override
  Widget build(BuildContext context) {
    String t(String label) => nasehTranslate(context, label);
    final frequency = product.payoutFrequency;
    final next = product.nextPeriodDate;
    final nextInterest = product.nextPeriodInterest;
    return RowsPanel(
      children: [
        DetailRow(
          icon: Lucide.cash,
          label: t('المبلغ'),
          value: formatMoney(product.principal),
        ),
        DetailRow(
          icon: Lucide.pie,
          label: t('العائد السنوي'),
          value: '${formatBp(product.annualRateBp)}%',
        ),
        if (frequency != null)
          DetailRow(
            icon: Lucide.repeat,
            label: t('العائد بيتحسب'),
            value: t(payoutLabels[frequency]!),
          ),
        DetailRow(
          icon: Lucide.calendar,
          label: t('بدأ'),
          value: formatDate(product.startDate),
        ),
        YieldHandlingRow(holding: holding),
        if (next != null)
          DetailRow(
            icon: Lucide.clock,
            label: t('الدفعة الجاية'),
            value: formatDate(next),
          ),
        if (nextInterest != null)
          DetailRow(
            icon: Lucide.trend,
            label: t('عائد الدفعة الجاية'),
            value: formatMoney(nextInterest),
          ),
        DetailRow(
          icon: Lucide.savings,
          label: t('عائد اتجمّع لحد دلوقتي'),
          value: formatMoney(product.accruedInterest),
        ),
      ],
    );
  }
}

/// Where the interest goes, with the receiving account's name when paid out.
class YieldHandlingRow extends ConsumerWidget {
  const YieldHandlingRow({super.key, required this.holding});

  final Holding holding;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final handling = holding.yieldHandling;
    final accountId = holding.payoutAccountId;
    final accountName = accountId == null
        ? null
        : ref
              .watch(accountsProvider)
              .value
              ?.accounts
              .where((account) => account.id == accountId)
              .firstOrNull
              ?.name;
    final title = nasehTranslate(context, yieldHandlingTitles[handling]!);
    return DetailRow(
      icon: Lucide.wallet,
      label: nasehTranslate(context, 'العائد بيروح فين'),
      value: accountName == null ? title : joinDetails([title, accountName]),
    );
  }
}
