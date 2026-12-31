import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../debts/presentation/debt_style.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/data/planning_models.dart';

/// What a row of the follow-up card says: plain [text], and an [alert] shown
/// in the danger tone.
typedef FollowUpSignal = ({String? text, String? alert});

FollowUpSignal _plain(String text) => (text: text, alert: null);
FollowUpSignal _alert(String alert) => (text: null, alert: alert);

String _percent(int value) => '${formatCount(value)}%';

String _progress(
  String name,
  int done,
  int total,
  int percent,
  String code,
) => tr(
  '$name: ${formatWholeAmount(done)} من ${formatWholeMoney(total, currency: code)} (${_percent(percent)})',
  '$name: ${formatWholeAmount(done)} of ${formatWholeMoney(total, currency: code)} (${_percent(percent)})',
);

/// The server sends only the three most used budgets, so three over the limit
/// may be more.
FollowUpSignal budgetsSignal(List<Budget> budgets, String currency) {
  if (budgets.isEmpty) {
    return _plain(
      tr('حدّد سقف لمصروفك وتابعه.', 'Set a spending limit and follow it.'),
    );
  }
  final over = budgets.where((budget) => budget.isOver).toList();
  final first = budgets.first;
  return switch (over) {
    [] => _plain(
      _progress(first.name, first.spent, first.amount, first.percent, currency),
    ),
    [final one] => _alert(
      tr(
        '${one.name}: عدّت الحد بـ${formatWholeMoney(one.spent - one.amount, currency: currency)}',
        '${one.name}: over by ${formatWholeMoney(one.spent - one.amount, currency: currency)}',
      ),
    ),
    [final one, final two] => _alert(
      tr(
        'عدّوا الحد: ${one.name} و${two.name}',
        'Over the limit: ${one.name} and ${two.name}',
      ),
    ),
    _ => _alert(
      tr(
        '${formatCount(over.length)} ميزانيات أو أكتر عدّت الحد',
        '${over.length} or more budgets over the limit',
      ),
    ),
  };
}

/// Unfinished goals come first, so a finished first goal means all are done.
FollowUpSignal goalsSignal(List<Goal> goals, String currency) {
  final goal = goals.firstOrNull;
  if (goal == null) {
    return _plain(
      tr('ابدأ بهدف صغير وحوّش له.', 'Start with a small goal to save for.'),
    );
  }
  if (goal.isDone) {
    return _plain(tr('كل أهدافك اتحققت.', 'All your goals are reached.'));
  }
  return _plain(
    _progress(
      goal.name,
      goal.savedAmount,
      goal.targetAmount,
      goal.percent,
      currency,
    ),
  );
}

/// The totals leave out other currencies and debts kept out of net worth, so
/// zero totals never claim there are no debts.
FollowUpSignal debtsSignal(DebtsOverview debts, String currency) {
  String money(int value) => formatWholeMoney(value, currency: currency);
  final totals = [
    if (debts.lent > 0)
      tr('ليك ${money(debts.lent)}', 'Owed to you: ${money(debts.lent)}'),
    if (debts.borrowed > 0)
      tr('عليك ${money(debts.borrowed)}', 'You owe: ${money(debts.borrowed)}'),
  ];
  if (debts.isEmpty) {
    return _plain(
      tr('تابع اللي ليك واللي عليك.', 'Follow what you are owed and owe.'),
    );
  }
  final overdue = debts.overdueCount;
  return (
    text: totals.isEmpty ? null : totals.join(' · '),
    alert: overdue == 0
        ? null
        : tr('متأخر: ${debtCount(overdue)}', 'Overdue: ${debtCount(overdue)}'),
  );
}
