import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'goal_style.dart';

/// How much is saved, the bar and what is left.
class GoalSummaryCard extends StatelessWidget {
  const GoalSummaryCard({super.key, required this.goal});

  final Goal goal;

  String get _footer {
    if (goal.isDone) return tr('الهدف اتحقق', 'Goal reached');
    final left = tr(
      'فاضل ${formatAmount(goal.remainingAmount)}',
      '${formatAmount(goal.remainingAmount)} left',
    );
    final deadline = goal.deadline;
    return deadline == null
        ? left
        : tr(
            '$left · الميعاد ${monthYear(deadline)}',
            '$left · due ${monthYear(deadline)}',
          );
  }

  @override
  Widget build(BuildContext context) {
    final soft = Colors.white.withValues(alpha: 0.85);
    return BrandGradientBox(
      angle: 148.796,
      radius: BorderRadius.circular(NasehShape.dialog),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 22),
      child: Column(
        spacing: 4,
        children: [
          NasehText('جمعت', style: NasehType.body.copyWith(color: soft)),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 6,
              children: [
                Text(
                  formatAmount(goal.savedAmount),
                  textDirection: TextDirection.ltr,
                  style: NasehType.display.copyWith(color: Colors.white),
                ),
                Text(
                  tr(
                    'من ${formatAmount(goal.targetAmount)}',
                    'of ${formatAmount(goal.targetAmount)}',
                  ),
                  style: NasehType.h3.copyWith(color: soft),
                ),
              ],
            ),
          ),
          ShareBar(
            key: ValueKey('detail-bar-${goal.id}'),
            share: goal.percent.toDouble(),
            color: Colors.white,
            track: const Color(0x40FFFFFF),
            height: 10,
          ),
          Text(_footer, style: NasehType.captionMedium.copyWith(color: soft)),
        ],
      ),
    );
  }
}

/// Monthly saving, age and when the goal is expected to be reached.
class GoalFacts extends StatelessWidget {
  const GoalFacts({super.key, required this.goal, this.now});

  final Goal goal;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final eta = goal.etaDate;
    final facts = [
      ('متوقع', eta == null ? '—' : formatPattern('MMMM', eta)),
      ('بقالك', goalAge(goal, now: now)),
      (
        'شهريًا',
        goal.monthlyContribution == 0
            ? '—'
            : formatAmount(goal.monthlyContribution),
      ),
    ];
    return Row(
      spacing: 10,
      children: [
        for (final (label, value) in facts)
          Expanded(
            child: NasehCard(
              radius: NasehShape.tile,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: SizedBox(
                width: double.infinity,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 2,
                  children: [
                    NasehText(
                      label,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(value, style: NasehType.numberM),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
