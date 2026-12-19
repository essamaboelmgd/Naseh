import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/plan_models.dart';

/// «استراتيجية الشهر»: how the income is split, one tap to switch.
class StrategyPanel extends StatelessWidget {
  const StrategyPanel({
    super.key,
    required this.plan,
    required this.onSelect,
    this.busy = false,
  });

  final FinancialPlan plan;
  final ValueChanged<PlanStrategy> onSelect;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final settings = plan.settings;
    final split = plan.splitOf(PlanStrategy.rule503020);
    final savings = plan.buckets
        .where((bucket) => bucket.key == BucketKey.savings)
        .firstOrNull;
    final payFirstSelected = settings.strategy == PlanStrategy.payYourselfFirst;
    return NasehCard(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      child: Column(
        children: [
          _StrategyRow(
            title: split == null
                ? '\u202D50 / 30 / 20\u202C'
                : '\u202D${split.essentials} / ${split.wants} / ${split.savings}\u202C',
            subtitle: 'ضروريات / رغبات / ادخار',
            selected: settings.strategy == PlanStrategy.rule503020,
            onTap: busy ? null : () => onSelect(PlanStrategy.rule503020),
          ),
          _StrategyRow(
            title: 'ادخر الأول',
            subtitle: payFirstSelected && savings != null
                ? 'حوّل ${formatAmount(savings.planned)} أول ما تقبض'
                : 'حوّل ${formatPercent(settings.savingsPercent)} من دخلك أول ما تقبض',
            selected: payFirstSelected,
            onTap: busy ? null : () => onSelect(PlanStrategy.payYourselfFirst),
          ),
        ],
      ),
    );
  }
}

class _StrategyRow extends StatelessWidget {
  const _StrategyRow({
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Row(
            spacing: 12,
            children: [
              Container(
                width: 22,
                height: 22,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: selected ? NasehColors.brand500 : null,
                  shape: BoxShape.circle,
                  border: selected
                      ? null
                      : Border.all(
                          color: NasehPalette.of(context).line,
                          width: 2,
                        ),
                ),
                child: selected
                    ? const LucideIcon(
                        Lucide.check,
                        size: 12,
                        color: Colors.white,
                      )
                    : null,
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 1,
                  children: [
                    Text(title, style: NasehType.bodyStrong),
                    Text(
                      subtitle,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
