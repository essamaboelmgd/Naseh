import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../goals/presentation/goal_style.dart';

/// The first goals, unfinished first, shown on the home screen.
class GoalsCard extends StatelessWidget {
  const GoalsCard({super.key, required this.goals});

  final List<Goal> goals;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        spacing: 14,
        children: [
          SectionHeader(
            title: 'الأهداف',
            action: 'عرض الكل',
            onTap: () => context.go('/planning/goals'),
          ),
          for (final goal in goals) _GoalRow(goal: goal),
        ],
      ),
    );
  }
}

class _GoalRow extends StatelessWidget {
  const _GoalRow({required this.goal});

  final Goal goal;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => context.push('/goals/${goal.id}'),
      child: Row(
        spacing: 12,
        children: [
          IconBadge(icon: goalIcon(goal.icon), tone: goal.tone),
          Expanded(
            child: Column(
              spacing: 6,
              children: [
                Row(
                  spacing: 8,
                  children: [
                    Expanded(
                      child: Text(
                        goal.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: NasehType.bodyStrong,
                      ),
                    ),
                    Text(
                      '${formatAmount(goal.savedAmount)} / '
                      '${formatAmount(goal.targetAmount)}',
                      textDirection: TextDirection.ltr,
                      style: NasehType.captionMedium.copyWith(
                        color: NasehColors.ink600,
                      ),
                    ),
                  ],
                ),
                ShareBar(
                  key: ValueKey('home-goal-${goal.id}'),
                  share: goal.percent.toDouble(),
                  color: goalBarColor(goal),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
