import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'plan_donut.dart';
import 'plan_style.dart';

/// «فلوس الاستثمار»: how much goes to investing this month and how it is
/// shared between gold, funds, certificates and the rest.
class InvestmentPanel extends StatelessWidget {
  const InvestmentPanel({
    super.key,
    required this.plan,
    required this.investment,
    required this.onEdit,
  });

  final FinancialPlan plan;
  final PlanInvestment investment;
  final VoidCallback onEdit;

  String get _source {
    if (investment.source == InvestmentSource.investmentsBucket) {
      final share = plan.settings.allocation?.investments ?? 0;
      return tr(
        'ده جزء الاستثمار في توزيع دخلك (${formatPercent(share)}).',
        'This is the investment part of your income split (${formatPercent(share)}).',
      );
    }
    if (investment.percentOfSavings == 0) {
      return tr(
        'لسه ما حددتش تستثمر قد إيه. اختار نسبة من فلوس الادخار.',
        'You have not set how much to invest yet. Choose a share of your savings.',
      );
    }
    return tr(
      '${formatPercent(investment.percentOfSavings)} من فلوس الادخار بتروح للاستثمار.',
      '${formatPercent(investment.percentOfSavings)} of your savings goes to investments.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final split = investment.split;
    return NasehCard(
      radius: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 14,
        children: [
          Row(
            spacing: 12,
            children: [
              const IconBadge(icon: Lucide.trend, tone: 'violet'),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NasehText('فلوس الاستثمار', style: NasehType.bodyStrong),
                    Text(
                      _source,
                      style: NasehType.caption.copyWith(color: palette.muted),
                    ),
                  ],
                ),
              ),
              MoneyText(
                investment.planned,
                currency: plan.currency,
                style: NasehType.bodyStrong,
              ),
            ],
          ),
          if (split.isEmpty)
            NasehText(
              'تقدر تقسمها: جزء دهب، جزء صندوق، جزء شهادة… وناصح يقولك كل جزء كام.',
              style: NasehType.caption.copyWith(color: palette.muted),
            )
          else
            Row(
              spacing: 16,
              children: [
                PlanDonut(
                  size: 92,
                  thickness: 12,
                  slices: [
                    for (final share in split)
                      (
                        percent: share.percent,
                        color: investmentColors[share.kind]!,
                      ),
                  ],
                ),
                Expanded(
                  child: Column(
                    spacing: 8,
                    children: [
                      for (final share in split)
                        SplitLegendRow(
                          color: investmentColors[share.kind]!,
                          title: investmentTitles[share.kind]!,
                          percent: share.percent,
                          amount: share.amount,
                          currency: plan.currency,
                        ),
                    ],
                  ),
                ),
              ],
            ),
          NasehButton(
            label: split.isEmpty
                ? tr('قسّم الاستثمار', 'Split your investing')
                : tr('عدّل تقسيم الاستثمار', 'Edit the investment split'),
            icon: Lucide.pie,
            variant: NasehButtonVariant.secondary,
            size: NasehButtonSize.medium,
            onPressed: onEdit,
          ),
        ],
      ),
    );
  }
}
