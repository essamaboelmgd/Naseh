import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'plan_donut.dart';
import 'plan_style.dart';
import '../../../core/localization/app_language.dart';

/// «توزيع دخلك»: how the income is split, as a donut with the amounts and how
/// much of each part is used so far.
class AllocationPanel extends StatelessWidget {
  const AllocationPanel({
    super.key,
    required this.plan,
    required this.onChange,
  });

  final FinancialPlan plan;
  final VoidCallback onChange;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final custom = plan.settings.allocation != null;
    final strategy = plan.settings.strategy;
    return NasehCard(
      radius: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 2,
            children: [
              NasehText(
                custom
                    ? tr('تقسيمة بإيدك', 'Your own split')
                    : strategyTitles[strategy]!,
                style: NasehType.h3,
              ),
              NasehText(
                custom
                    ? tr(
                        'إنت اللي حددت نسبة كل جزء من دخلك.',
                        'You set the share of each part of your income.',
                      )
                    : strategyLines[strategy]!,
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
            ],
          ),
          Center(
            child: PlanDonut(
              size: 156,
              slices: [
                for (final bucket in plan.buckets)
                  (percent: bucket.percent, color: bucketColors[bucket.key]!),
              ],
              center: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  NasehText(
                    'دخلك',
                    style: NasehType.caption.copyWith(color: palette.muted),
                  ),
                  FittedBox(
                    child: MoneyText(
                      plan.expectedIncome,
                      currency: plan.currency,
                      style: NasehType.bodyStrong,
                    ),
                  ),
                ],
              ),
            ),
          ),
          for (final bucket in plan.buckets)
            _BucketLine(bucket: bucket, currency: plan.currency),
          NasehButton(
            label: 'غيّر طريقة التوزيع',
            icon: Lucide.sliders,
            variant: NasehButtonVariant.secondary,
            size: NasehButtonSize.medium,
            onPressed: onChange,
          ),
        ],
      ),
    );
  }
}

class _BucketLine extends StatelessWidget {
  const _BucketLine({required this.bucket, required this.currency});

  final PlanBucket bucket;
  final String currency;

  String get _used => switch (bucket.key) {
    BucketKey.essentials || BucketKey.wants => tr('صرفت', 'Spent'),
    BucketKey.savings => tr('حوّشت', 'Saved'),
    BucketKey.investments => tr('استثمرت', 'Invested'),
    BucketKey.debts => tr('سددت', 'Paid'),
  };

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final over = bucket.status == BucketStatus.over;
    return Column(
      spacing: 6,
      children: [
        SplitLegendRow(
          color: bucketColors[bucket.key]!,
          title: bucketTitles[bucket.key]!,
          note: bucketNotes[bucket.key],
          percent: bucket.percent,
          amount: bucket.planned,
          currency: currency,
        ),
        ShareBar(
          key: ValueKey('bucket-${bucket.key.api}'),
          share: bucket.planned == 0 ? 0 : bucket.spent * 100 / bucket.planned,
          color: over
              ? context.tone(NasehColors.danger500)
              : bucketColors[bucket.key]!,
          height: 6,
        ),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Text(
            '$_used ${formatMoney(bucket.spent, currency: currency)}'
            '${over ? ' · ${tr('عديت الحد', 'over the limit')}' : ''}',
            style: NasehType.caption.copyWith(
              color: over ? context.tone(NasehColors.danger500) : palette.muted,
            ),
          ),
        ),
      ],
    );
  }
}
