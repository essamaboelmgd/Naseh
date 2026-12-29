import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../budgets/presentation/budget_style.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../recurring/application/due_label.dart';

/// The most used budgets, shown on the home screen.
class BudgetsCard extends StatelessWidget {
  const BudgetsCard({super.key, required this.budgets});

  final List<Budget> budgets;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        spacing: 14,
        children: [
          Row(
            children: [
              Expanded(child: NasehText('الميزانيات', style: NasehType.h3)),
              InkWell(
                onTap: () => context.push('/planning/budgets'),
                child: Text(
                  tr(
                    '${dayCount(budgets.first.daysLeft)} فاضلين',
                    '${dayCount(budgets.first.daysLeft)} ${budgets.first.daysLeft == 1 ? 'day' : 'days'} left',
                  ),
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
            ],
          ),
          for (final budget in budgets) _BudgetRow(budget: budget),
        ],
      ),
    );
  }
}

class _BudgetRow extends StatelessWidget {
  const _BudgetRow({required this.budget});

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
              spacing: 6,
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
