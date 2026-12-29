import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'goal_style.dart';

void openGoal(BuildContext context, Goal goal) =>
    context.push('/goals/${goal.id}');

/// The dark card of the goal that matters most right now.
class GoalHeroCard extends StatelessWidget {
  const GoalHeroCard({super.key, required this.goal, this.emergencyMonths});

  final Goal goal;

  /// Months of spending the emergency fund should cover, when it is one.
  final int? emergencyMonths;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).onDeep,
    );
    final colors = toneColors(goal.tone);
    return Material(
      color: NasehPalette.of(context).deep,
      borderRadius: BorderRadius.circular(NasehShape.dialog),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => openGoal(context, goal),
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            spacing: 12,
            children: [
              Row(
                spacing: 10,
                children: [
                  _GoalBadge(goal: goal, colors: colors),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 1,
                      children: [
                        Text(
                          goal.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: NasehType.h3.copyWith(color: Colors.white),
                        ),
                        Text(
                          goalSubtitle(goal, emergencyMonths: emergencyMonths),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: muted,
                        ),
                      ],
                    ),
                  ),
                  if (goal.priority)
                    const StatusPill(
                      label: 'أولوية',
                      color: NasehColors.ink900,
                      background: NasehColors.accent50,
                      icon: Lucide.fire,
                    ),
                ],
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                spacing: 8,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    spacing: 6,
                    children: [
                      Text(
                        formatAmount(goal.savedAmount),
                        textDirection: TextDirection.ltr,
                        style: NasehType.numberL.copyWith(color: Colors.white),
                      ),
                      Text(
                        currencyLabel('EGP'),
                        style: NasehType.captionMedium.copyWith(
                          color: NasehPalette.of(context).onDeep,
                        ),
                      ),
                    ],
                  ),
                  Text(
                    tr(
                      'من ${formatAmount(goal.targetAmount)}',
                      'of ${formatAmount(goal.targetAmount)}',
                    ),
                    style: NasehType.body.copyWith(
                      color: NasehPalette.of(context).onDeep,
                    ),
                  ),
                ],
              ),
              ShareBar(
                key: ValueKey('hero-bar-${goal.id}'),
                share: goal.percent.toDouble(),
                color: NasehColors.brand400,
                track: NasehColors.ink800,
                height: 10,
              ),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  goalHint(goal),
                  style: NasehType.captionMedium.copyWith(
                    color: goal.status == GoalStatus.behind
                        ? NasehColors.accent500
                        : NasehColors.brand400,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _GoalBadge extends StatelessWidget {
  const _GoalBadge({required this.goal, required this.colors});

  final Goal goal;
  final ToneColors colors;

  @override
  Widget build(BuildContext context) => Container(
    width: 40,
    height: 40,
    decoration: BoxDecoration(
      color: colors.background,
      borderRadius: BorderRadius.circular(12),
    ),
    alignment: Alignment.center,
    child: LucideIcon(goalIcon(goal.icon), size: 20, color: colors.foreground),
  );
}

/// The panel of the other goals, each with its saved and target amounts.
class GoalsPanel extends StatelessWidget {
  const GoalsPanel({super.key, required this.goals});

  final List<Goal> goals;

  @override
  Widget build(BuildContext context) => NasehCard(
    radius: 20,
    child: Column(
      spacing: 18,
      children: [for (final goal in goals) GoalRow(goal: goal)],
    ),
  );
}

class GoalRow extends StatelessWidget {
  const GoalRow({super.key, required this.goal});

  final Goal goal;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => openGoal(context, goal),
      borderRadius: BorderRadius.circular(NasehShape.tile),
      child: Column(
        spacing: 8,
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
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
          ShareBar(
            key: ValueKey('bar-${goal.id}'),
            share: goal.percent.toDouble(),
            color: goalBarColor(goal),
            height: 8,
          ),
        ],
      ),
    );
  }
}

/// «خلّصت هدف»: the goal that was just reached and where its money can go next.
class GoalDoneCard extends StatelessWidget {
  const GoalDoneCard({super.key, required this.goal, required this.onReuse});

  final Goal goal;
  final VoidCallback onReuse;

  @override
  Widget build(BuildContext context) {
    final months = goal.monthsToComplete ?? 1;
    final monthly = goal.monthlyContribution;
    return Material(
      color: context.tone(NasehColors.accent50),
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onReuse,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            spacing: 6,
            children: [
              Row(
                spacing: 8,
                children: [
                  LucideIcon(
                    Lucide.gift,
                    size: 18,
                    color: context.tone(NasehColors.ink900),
                  ),
                  Expanded(
                    child: Text(
                      tr(
                        'خلّصت هدف «${goal.name}»',
                        'You reached your goal “${goal.name}”',
                      ),
                      style: NasehType.bodyStrong,
                    ),
                  ),
                ],
              ),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  monthly > 0
                      ? tr(
                          'جمعت ${formatAmount(goal.savedAmount)} في ${monthCount(months)}. نحوّل الـ ${formatAmount(monthly)} الشهرية لهدف تاني؟',
                          'You saved ${formatAmount(goal.savedAmount)} in ${monthCount(months)}. Move the monthly ${formatAmount(monthly)} to another goal?',
                        )
                      : tr(
                          'جمعت ${formatAmount(goal.savedAmount)} في ${monthCount(months)}. تبدأ هدف تاني؟',
                          'You saved ${formatAmount(goal.savedAmount)} in ${monthCount(months)}. Start another goal?',
                        ),
                  style: NasehType.caption.copyWith(
                    color: context.tone(NasehColors.ink900),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
