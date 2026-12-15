import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../transactions/presentation/transaction_tile.dart';
import 'budget_ring.dart';
import 'budget_sheet.dart';
import 'budget_style.dart';

final _shortDate = DateFormat('d MMM', 'ar_EG');
const _barsHeight = 96.0;

class BudgetDetailScreen extends ConsumerStatefulWidget {
  const BudgetDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<BudgetDetailScreen> createState() => _BudgetDetailScreenState();
}

class _BudgetDetailScreenState extends ConsumerState<BudgetDetailScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function(FinanceActions actions) action,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('تمسح الميزانية؟'),
        content: const Text('العمليات نفسها مش هتتمسح.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
            child: const Text('امسح الميزانية'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await _run((actions) async {
      await actions.deleteBudget(widget.id);
      if (mounted) context.pop();
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(budgetDetailProvider(widget.id));
    final detail = async.value;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(budgetDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Summary(budget: detail.budget),
                if (detail.history.length > 1) ...[
                  const SizedBox(height: 16),
                  _History(history: detail.history, budget: detail.budget),
                ],
                const SizedBox(height: 16),
                _Matching(transactions: detail),
                const SizedBox(height: 16),
                _Actions(
                  budget: detail.budget,
                  busy: _busy,
                  onArchive: () => _run(
                    (actions) => actions.updateBudget(widget.id, {
                      'archived': !detail.budget.archived,
                    }),
                  ),
                  onDelete: _delete,
                ),
                ErrorText(_error),
              ],
            ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final color = budgetColor(budget.status);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(budget.name, style: NasehTextStyles.h2),
            ),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                '${budgetPeriodLabels[budget.period]}'
                '${budget.archived ? ' · مؤرشفة' : ''} · ${budgetDaysLeft(budget)}',
                style: NasehTextStyles.caption.copyWith(
                  color: NasehColors.ink600,
                ),
              ),
            ),
            const SizedBox(height: 20),
            BudgetRing(percent: budget.percent, color: color),
            const SizedBox(height: 16),
            MoneyText(budget.spent, style: NasehTextStyles.numberL),
            Text(
              'من ${formatMoney(budget.amount)}',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              budgetRemainingLine(budget),
              style: NasehTextStyles.bodyStrong.copyWith(
                color: budget.isOver ? NasehColors.danger500 : color,
              ),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final category in budget.categories)
                  Chip(
                    avatar: LucideIcon(
                      categoryIcon(category.icon),
                      size: 16,
                      color: toneColors(category.tone).foreground,
                    ),
                    label: Text(category.name),
                    backgroundColor: toneColors(category.tone).background,
                    side: BorderSide.none,
                    shape: const StadiumBorder(),
                    labelStyle: NasehTextStyles.caption,
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _History extends StatelessWidget {
  const _History({required this.history, required this.budget});

  final List<BudgetPeriodPoint> history;
  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final ceiling = history.fold<int>(
      budget.amount,
      (max, point) => point.spent > max ? point.spent : max,
    );
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('آخر 6 فترات', style: NasehTextStyles.h3),
            const SizedBox(height: 16),
            SizedBox(
              height: _barsHeight + 24,
              child: Stack(
                children: [
                  PositionedDirectional(
                    start: 0,
                    end: 0,
                    bottom: 24 + _barsHeight * budget.amount / ceiling,
                    child: Container(height: 1, color: NasehColors.ink400),
                  ),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      for (final point in history)
                        Expanded(
                          child: _Bar(
                            point: point,
                            ceiling: ceiling,
                            current: point == history.last,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Bar extends StatelessWidget {
  const _Bar({
    required this.point,
    required this.ceiling,
    required this.current,
  });

  final BudgetPeriodPoint point;
  final int ceiling;
  final bool current;

  @override
  Widget build(BuildContext context) {
    final height = point.spent == 0
        ? 2.0
        : (_barsHeight * point.spent / ceiling).clamp(4.0, _barsHeight);
    final color = point.isOver ? NasehColors.danger500 : NasehColors.brand500;
    return Column(
      mainAxisAlignment: MainAxisAlignment.end,
      children: [
        Container(
          width: 22,
          height: height,
          decoration: BoxDecoration(
            color: current ? color : color.withValues(alpha: 0.45),
            borderRadius: BorderRadius.circular(6),
          ),
        ),
        const SizedBox(height: 6),
        SizedBox(
          height: 18,
          child: Text(
            _shortDate.format(point.start),
            style: NasehTextStyles.micro.copyWith(color: NasehColors.ink600),
          ),
        ),
      ],
    );
  }
}

class _Matching extends StatelessWidget {
  const _Matching({required this.transactions});

  final BudgetDetail transactions;

  @override
  Widget build(BuildContext context) {
    final items = transactions.transactions;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('اللي اتحسب عليها', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            if (items.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text(
                  'مفيش مصروفات على الميزانية دي الفترة دي.',
                  style: NasehTextStyles.body.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
              )
            else
              for (final transaction in items)
                TransactionTile(transaction: transaction),
          ],
        ),
      ),
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.budget,
    required this.busy,
    required this.onArchive,
    required this.onDelete,
  });

  final Budget budget;
  final bool busy;
  final VoidCallback onArchive;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Column(
        children: [
          ListTile(
            leading: const LucideIcon(Lucide.edit),
            title: const Text('تعديل الميزانية'),
            onTap: () => showBudgetSheet(context, editing: budget),
          ),
          ListTile(
            enabled: !busy,
            leading: LucideIcon(
              budget.archived ? Lucide.archiveRestore : Lucide.archive,
            ),
            title: Text(
              budget.archived ? 'رجّعها من الأرشيف' : 'أرشف الميزانية',
            ),
            onTap: onArchive,
          ),
          ListTile(
            enabled: !busy,
            leading: const LucideIcon(
              Lucide.trash,
              color: NasehColors.danger500,
            ),
            title: Text(
              'امسح الميزانية',
              style: NasehTextStyles.body.copyWith(
                color: NasehColors.danger500,
              ),
            ),
            onTap: onDelete,
          ),
        ],
      ),
    );
  }
}
