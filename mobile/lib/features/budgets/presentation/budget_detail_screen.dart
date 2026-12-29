import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../transactions/presentation/transaction_tile.dart';
import 'budget_history_chart.dart';
import 'budget_sheet.dart';
import 'budget_style.dart';

class BudgetDetailScreen extends ConsumerWidget {
  const BudgetDetailScreen({super.key, required this.id});

  final String id;

  Future<void> _edit(BuildContext context, Budget budget) async {
    final deleted = await showBudgetSheet(context, editing: budget);
    if (deleted == true && context.mounted) context.pop();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(budgetDetailProvider(id));
    final detail = async.value;

    return Scaffold(
      appBar: NasehAppBar(
        title: detail?.budget.name ?? '',
        action: detail == null
            ? null
            : NasehIconButton(
                icon: Lucide.edit,
                tooltip: 'تعديل الميزانية',
                onPressed: () => _edit(context, detail.budget),
              ),
      ),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(budgetDetailProvider(id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
              children: [
                _Summary(budget: detail.budget),
                if (detail.history.length > 1) ...[
                  const SizedBox(height: 14),
                  _History(detail: detail),
                ],
                const SizedBox(height: 14),
                const SectionHeader(title: 'اللي اتحسب عليها'),
                const SizedBox(height: 14),
                _Matching(transactions: detail.transactions),
              ],
            ),
    );
  }
}

/// What is left, the bar and how much of the limit is spent.
class _Summary extends StatelessWidget {
  const _Summary({required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final color = budgetColor(budget.status);
    final category = budget.categories.firstOrNull;
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return NasehCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        spacing: 10,
        children: [
          Row(
            spacing: 12,
            children: [
              if (category != null)
                IconBadge.category(category)
              else
                const IconBadge(icon: Lucide.pie, tone: 'gray'),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 2,
                  children: [
                    Text(
                      tr(
                        '${budget.isOver ? tr('عديت الحد بـ', 'Over the limit by') : tr('فاضلك', 'Remaining')}'
                            '${budget.archived ? tr(' · مؤرشفة', ' · Archived') : ''}',
                        '${budget.isOver ? 'Over budget by' : 'Remaining'}'
                            '${budget.archived ? ' · Archived' : ''}',
                      ),
                      style: muted,
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      spacing: 6,
                      children: [
                        Text(
                          formatAmount(budget.remaining.abs()),
                          textDirection: TextDirection.ltr,
                          style: NasehType.numberL.copyWith(
                            color: budget.isOver
                                ? context.tone(NasehColors.danger500)
                                : NasehPalette.of(context).ink,
                          ),
                        ),
                        Text(
                          currencyLabel('EGP'),
                          style: NasehType.captionMedium.copyWith(
                            color: NasehPalette.of(context).muted,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          ShareBar(
            key: ValueKey('bar-${budget.id}'),
            share: budget.percent.toDouble(),
            color: color,
            height: 10,
          ),
          Row(
            children: [
              Expanded(
                child: Text(
                  tr(
                    'صرفت ${formatAmount(budget.spent)} من '
                        '${formatAmount(budget.amount)}',
                    'Spent ${formatAmount(budget.spent)} of '
                        '${formatAmount(budget.amount)}',
                  ),
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              StatusPill(
                label: formatPercent(budget.percent),
                color: color,
                background: budgetTint(budget.status),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _History extends StatelessWidget {
  const _History({required this.detail});

  final BudgetDetail detail;

  @override
  Widget build(BuildContext context) {
    final budget = detail.budget;
    final weekly = budget.period == BudgetPeriod.weekly;
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          SectionHeader(
            title: weekly ? tr('بالأسبوع', 'Weekly') : tr('بالشهر', 'Monthly'),
          ),
          BudgetHistoryChart(
            history: detail.history,
            limit: budget.amount,
            period: budget.period,
          ),
          Row(
            spacing: 6,
            children: [
              LucideIcon(
                Lucide.info,
                size: 14,
                color: NasehPalette.of(context).subtle,
              ),
              Expanded(
                child: Text(
                  weekly
                      ? tr(
                          'الخط الأحمر = ${formatMoney(budget.amount)} حد كل أسبوع',
                          'Red line = weekly limit of ${formatMoney(budget.amount)}',
                        )
                      : tr(
                          'الخط الأحمر = ${formatMoney(budget.amount)} حد كل شهر',
                          'Red line = monthly limit of ${formatMoney(budget.amount)}',
                        ),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Matching extends StatelessWidget {
  const _Matching({required this.transactions});

  final List<Transaction> transactions;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      child: transactions.isEmpty
          ? Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: NasehText(
                'مفيش مصروفات على الميزانية دي الفترة دي.',
                style: NasehType.body.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            )
          : Column(
              children: [
                for (final transaction in transactions)
                  TransactionTile(transaction: transaction),
              ],
            ),
    );
  }
}
