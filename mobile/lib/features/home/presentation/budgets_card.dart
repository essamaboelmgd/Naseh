import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';
import '../../budgets/presentation/budget_style.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';

/// The most used budgets, shown on the home screen.
class BudgetsCard extends StatelessWidget {
  const BudgetsCard({super.key, required this.budgets});

  final List<Budget> budgets;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('الميزانيات', style: NasehTextStyles.h3),
                ),
                TextButton(
                  onPressed: () => context.go('/planning'),
                  child: const Text('الكل'),
                ),
              ],
            ),
            for (final budget in budgets) _BudgetRow(budget: budget),
          ],
        ),
      ),
    );
  }
}

class _BudgetRow extends StatelessWidget {
  const _BudgetRow({required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final color = budgetColor(budget.status);
    return InkWell(
      onTap: () => context.push('/budgets/${budget.id}'),
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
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
                    style: NasehTextStyles.bodyStrong,
                  ),
                ),
                Text(
                  '${formatAmount(budget.spent)} / ${formatMoney(budget.amount)}',
                  style: NasehTextStyles.caption.copyWith(
                    color: budget.isOver
                        ? NasehColors.danger500
                        : NasehColors.ink600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ShareBar(share: budget.percent.toDouble(), color: color),
          ],
        ),
      ),
    );
  }
}
