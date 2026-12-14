import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'budget_sheet.dart';
import 'budget_style.dart';

class BudgetsTab extends ConsumerWidget {
  const BudgetsTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(budgetsProvider);
    final data = async.value;

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(budgetsProvider);
        await ref
            .read(budgetsProvider.future)
            .then<void>((_) {}, onError: (Object _) {});
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
        children: [
          if (data == null)
            AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(budgetsProvider),
            )
          else if (data.budgets.isEmpty)
            const _EmptyBudgets()
          else ...[
            _SummaryCard(summary: data.summary),
            const SizedBox(height: 12),
            for (final budget in data.budgets) ...[
              BudgetCard(budget: budget),
              const SizedBox(height: 12),
            ],
            NasehButton(
              label: 'ميزانية جديدة',
              variant: NasehButtonVariant.secondary,
              icon: Icons.add,
              onPressed: () => showBudgetSheet(context),
            ),
          ],
        ],
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.summary});

  final BudgetsSummary summary;

  @override
  Widget build(BuildContext context) {
    final percent = summary.totalBudgeted == 0
        ? 0.0
        : summary.totalSpent * 100 / summary.totalBudgeted;
    final over = summary.totalSpent > summary.totalBudgeted;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'صرفت من ميزانياتك',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
            const SizedBox(height: 4),
            MoneyText(summary.totalSpent, style: NasehTextStyles.numberL),
            const SizedBox(height: 12),
            ShareBar(
              share: percent,
              color: over ? NasehColors.danger500 : NasehColors.brand500,
            ),
            const SizedBox(height: 8),
            Text(
              'من ${formatMoney(summary.totalBudgeted)}',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class BudgetCard extends StatelessWidget {
  const BudgetCard({super.key, required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final color = budgetColor(budget.status);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/budgets/${budget.id}'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      budget.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NasehTextStyles.h3,
                    ),
                  ),
                  StatusPill(
                    label: budgetStatusLabels[budget.status]!,
                    color: color,
                    background: budgetTint(budget.status),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                '${formatMoney(budget.spent)} من ${formatMoney(budget.amount)}'
                ' · ${budgetPeriodLabels[budget.period]}',
                style: NasehTextStyles.caption.copyWith(
                  color: NasehColors.ink600,
                ),
              ),
              const SizedBox(height: 12),
              ShareBar(
                key: ValueKey('bar-${budget.id}'),
                share: budget.percent.toDouble(),
                color: color,
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      budgetRemainingLine(budget),
                      style: NasehTextStyles.captionMedium.copyWith(
                        color: budget.isOver
                            ? NasehColors.danger500
                            : NasehColors.ink900,
                      ),
                    ),
                  ),
                  Text(
                    budgetDaysLeft(budget),
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EmptyBudgets extends StatelessWidget {
  const _EmptyBudgets();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NasehColors.brand50,
                borderRadius: BorderRadius.circular(NasehRadius.md),
              ),
              child: const Icon(
                Icons.pie_chart_outline,
                color: NasehColors.brand600,
              ),
            ),
            const SizedBox(height: 14),
            const Text('لسه مفيش ميزانيات', style: NasehTextStyles.h3),
            const SizedBox(height: 6),
            Text(
              'حدّد حد للأكل أو المواصلات أو أي فئة، وهنقولك لو قربت تعدّيه.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 20),
            NasehButton(
              label: 'اعمل أول ميزانية',
              variant: NasehButtonVariant.brand,
              icon: Icons.add,
              onPressed: () => showBudgetSheet(context),
            ),
          ],
        ),
      ),
    );
  }
}
