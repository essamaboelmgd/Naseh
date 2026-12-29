import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../application/goal_form.dart';
import 'contribution_tile.dart';
import 'goal_cards.dart';
import 'goal_sheet.dart';
import '../../../core/localization/app_language.dart';

/// The goal to put first: the one marked as a priority, else the one closest
/// to its target.
Goal? heroGoal(GoalList list) {
  final active = list.active;
  if (active.isEmpty) return null;
  return active.where((goal) => goal.priority).firstOrNull ??
      active.where((goal) => goal.id == list.summary.nearestId).firstOrNull ??
      active.first;
}

/// C4: every goal and how far along it is.
class GoalsScreen extends ConsumerWidget {
  const GoalsScreen({super.key});

  Future<void> _create(
    BuildContext context,
    GoalList list, {
    GoalForm? prefill,
  }) => showGoalSheet(
    context,
    prefill: prefill,
    canBeEmergency: !list.goals.any((goal) => goal.isEmergency),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(goalsProvider);
    final data = async.value;
    final emergencyMonths = ref
        .watch(planProvider)
        .value
        ?.settings
        .emergencyMonths;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(goalsProvider);
            await ref
                .read(goalsProvider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'أهدافك',
                actions: [
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'هدف جديد',
                    style: NasehIconStyle.ink,
                    onPressed: data == null
                        ? null
                        : () => _create(context, data),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (data == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(goalsProvider),
                )
              else if (data.goals.where((goal) => !goal.archived).isEmpty)
                EmptyState(
                  icon: Lucide.target,
                  title: 'لسه مفيش أهداف',
                  body:
                      'حدّد هدف زي مصيف أو لابتوب أو صندوق طوارئ، وهنقولك هتوصله إمتى.',
                  action: NasehButton(
                    label: 'اعمل أول هدف',
                    icon: Lucide.plus,
                    onPressed: () => _create(context, data),
                  ),
                )
              else
                ..._content(context, data, emergencyMonths),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _content(
    BuildContext context,
    GoalList data,
    int? emergencyMonths,
  ) {
    final hero = heroGoal(data);
    final others = [
      for (final goal in data.active)
        if (goal.id != hero?.id) goal,
    ];
    final done = data.summary.lastCompleted;
    return [
      if (hero != null)
        GoalHeroCard(goal: hero, emergencyMonths: emergencyMonths),
      if (others.isNotEmpty) ...[
        const SizedBox(height: 14),
        GoalsPanel(goals: others),
      ],
      if (done != null) ...[
        const SizedBox(height: 14),
        GoalDoneCard(
          goal: done,
          onReuse: () => _create(
            context,
            data,
            prefill: GoalForm(
              monthly: done.monthlyContribution == 0
                  ? ''
                  : toInputText(done.monthlyContribution),
            ),
          ),
        ),
      ],
      const SizedBox(height: 14),
      GoalsOverview(summary: data.summary),
      if (data.summary.recentContributions.isNotEmpty) ...[
        const SizedBox(height: 14),
        RecentContributions(items: data.summary.recentContributions),
      ],
    ];
  }
}

/// Everything saved across the active goals, and where it is heading.
class GoalsOverview extends StatelessWidget {
  const GoalsOverview({super.key, required this.summary});

  final GoalsSummary summary;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return NasehCard(
      radius: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          const SectionHeader(title: 'إجمالي مدخراتك'),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: 8,
            children: [
              MoneyText(summary.totalSaved, style: NasehType.numberL),
              Expanded(
                child: Text(
                  '${tr('من ${formatAmount(summary.totalTarget)} ', 'of ${formatAmount(summary.totalTarget)} ')}'
                  '· ${formatPercent(summary.percent)}',
                  style: muted,
                ),
              ),
            ],
          ),
          if (summary.series.length > 1)
            LineChart(
              values: [for (final point in summary.series) point.saved],
              color: NasehColors.brand500,
              projectedFrom: _firstProjected(summary.series),
              height: 64,
              semanticLabel: nasehTranslate(
                context,
                'المدخرات آخر 6 شهور والجاية',
              ),
            ),
          if (summary.plannedMonthly > 0)
            Text(
              tr(
                'المتقطع متوقع: مخطط تحوّش ${formatMoney(summary.plannedMonthly)} كل شهر',
                'The dashed part is expected: you plan to save ${formatMoney(summary.plannedMonthly)} a month',
              ),
              style: muted,
            ),
        ],
      ),
    );
  }
}

class RecentContributions extends StatelessWidget {
  const RecentContributions({super.key, required this.items});

  final List<RecentContribution> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 14,
      children: [
        const SectionHeader(title: 'آخر الإيداعات'),
        NasehCard(
          radius: 20,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          child: Column(
            children: [
              for (final item in items)
                ContributionTile(
                  contribution: item.contribution,
                  title: item.goalName,
                  onTap: () =>
                      context.push('/goals/${item.contribution.goalId}'),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

int? _firstProjected(List<GoalSeriesPoint> series) {
  final index = series.indexWhere((point) => point.projected);
  return index < 0 ? null : index;
}
