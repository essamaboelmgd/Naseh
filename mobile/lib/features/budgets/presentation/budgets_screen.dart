import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/advisor_tip.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../../recurring/application/due_label.dart';
import 'budget_sheet.dart';
import 'budget_style.dart';

/// The first page of the plan tab: every budget and how much of it is gone.
class BudgetsScreen extends ConsumerWidget {
  const BudgetsScreen({super.key});

  static const obligationsLocation = '/planning/obligations';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(budgetsProvider);
    final data = async.value;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(budgetsProvider);
            await ref
                .read(budgetsProvider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'الميزانيات',
                actions: [
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'ميزانية جديدة',
                    style: NasehIconStyle.ink,
                    onPressed: () => showBudgetSheet(context),
                  ),
                  NasehIconButton(
                    icon: Lucide.calendar,
                    tooltip: 'الالتزامات والاشتراكات',
                    onPressed: () => context.push(obligationsLocation),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (data == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(budgetsProvider),
                )
              else if (data.budgets.isEmpty)
                const _EmptyBudgets()
              else ...[
                _SummaryCard(list: data),
                const SizedBox(height: 14),
                _BudgetsPanel(budgets: data.budgets),
                const SizedBox(height: 14),
                AdvisorTip(
                  body: 'اسأل ناصح عن ميزانياتك وإزاي تظبطها.',
                  onTap: () => context.go('/naseh'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// The gradient card with the total spent across the budgets.
class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.list});

  final BudgetList list;

  @override
  Widget build(BuildContext context) {
    final summary = list.summary;
    final monthly = list.budgets
        .where((budget) => budget.period == BudgetPeriod.monthly)
        .firstOrNull;
    final soft = Colors.white.withValues(alpha: 0.85);
    // The period ends on the day the next one starts.
    final month = monthly == null
        ? null
        : formatPattern(
            'MMMM',
            monthly.rangeEnd.subtract(const Duration(days: 1)),
          );
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(NasehShape.dialog),
        gradient: const LinearGradient(
          begin: Alignment(-0.52, -1.64),
          end: Alignment(0.52, 1.64),
          colors: NasehColors.gradientBrand,
          stops: [0, 0.714],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 12,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  month == null
                      ? tr('صرفت من ميزانياتك', 'Spent from your budgets')
                      : tr(
                          'صرفت من ميزانية $month',
                          'Spent from the $month budget',
                        ),
                  style: NasehType.body.copyWith(color: soft),
                ),
              ),
              if (monthly != null) _DaysLeftPill(days: monthly.daysLeft),
            ],
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                formatAmount(summary.totalSpent),
                textDirection: TextDirection.ltr,
                style: NasehType.numberXl.copyWith(
                  fontSize: 44,
                  height: 1.1,
                  letterSpacing: -0.88,
                  color: Colors.white,
                ),
              ),
              const SizedBox(width: 6),
              Text(
                currencyLabel('EGP'),
                style: NasehType.captionMedium.copyWith(color: soft),
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  tr(
                    'من ${formatAmount(summary.totalBudgeted)}',
                    'of ${formatAmount(summary.totalBudgeted)}',
                  ),
                  style: NasehType.bodyStrong.copyWith(color: soft),
                ),
              ),
            ],
          ),
          ShareBar(
            share: summary.totalBudgeted == 0
                ? 0
                : summary.totalSpent * 100 / summary.totalBudgeted,
            color: Colors.white,
            track: const Color(0x40FFFFFF),
            height: 10,
          ),
          if (summary.dailyAllowance > 0)
            Text(
              tr(
                'يومي: تقدر تصرف ${formatWholeMoney(summary.dailyAllowance)} لحد آخر الشهر',
                'Daily: you can spend ${formatWholeMoney(summary.dailyAllowance)} until the end of the month',
              ),
              style: NasehType.captionMedium.copyWith(color: soft),
            ),
        ],
      ),
    );
  }
}

class _DaysLeftPill extends StatelessWidget {
  const _DaysLeftPill({required this.days});

  final int days;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: const Color(0x33FFFFFF),
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Text(
        days <= 1
            ? tr('آخر يوم', 'Last day')
            : tr('${dayCount(days)} فاضلين', '${dayCount(days)} left'),
        style: NasehType.captionMedium.copyWith(color: Colors.white),
      ),
    );
  }
}

class _BudgetsPanel extends StatelessWidget {
  const _BudgetsPanel({required this.budgets});

  final List<Budget> budgets;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        spacing: 16,
        children: [for (final budget in budgets) BudgetRow(budget: budget)],
      ),
    );
  }
}

/// One budget: its category, name, spent of limit and a bar.
class BudgetRow extends StatelessWidget {
  const BudgetRow({super.key, required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final category = budget.categories.firstOrNull;
    return InkWell(
      onTap: () => context.push('/budgets/${budget.id}'),
      child: Row(
        spacing: 12,
        children: [
          if (category != null)
            IconBadge.category(category)
          else
            const IconBadge(icon: Lucide.pie, tone: 'gray'),
          Expanded(
            child: Column(
              spacing: 8,
              children: [
                Row(
                  spacing: 8,
                  children: [
                    Expanded(
                      child: Text(
                        budget.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: NasehType.bodyStrong,
                      ),
                    ),
                    Text(
                      '${formatAmount(budget.spent)} / '
                      '${formatAmount(budget.amount)}',
                      textDirection: TextDirection.ltr,
                      style: NasehType.captionMedium.copyWith(
                        color: budget.isOver
                            ? context.tone(NasehColors.danger500)
                            : NasehPalette.of(context).muted,
                      ),
                    ),
                  ],
                ),
                ShareBar(
                  key: ValueKey('bar-${budget.id}'),
                  share: budget.percent.toDouble(),
                  color: budgetColor(budget.status),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptyBudgets extends StatelessWidget {
  const _EmptyBudgets();

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Lucide.pie,
      title: 'لسه مفيش ميزانيات',
      body: 'حدّد حد للأكل أو المواصلات أو أي فئة، وهنقولك لو قربت تعدّيه.',
      action: NasehButton(
        label: 'اعمل أول ميزانية',
        icon: Lucide.plus,
        onPressed: () => showBudgetSheet(context),
      ),
    );
  }
}
