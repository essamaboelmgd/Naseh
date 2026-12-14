import '../../finance/data/planning_models.dart';

const _weekDays = 7;

/// How the recurring list is split into sections, in display order.
class RecurringGroups {
  const RecurringGroups({
    required this.overdue,
    required this.thisWeek,
    required this.later,
    required this.finished,
  });

  final List<Recurring> overdue;
  final List<Recurring> thisWeek;
  final List<Recurring> later;
  final List<Recurring> finished;

  bool get isEmpty =>
      overdue.isEmpty && thisWeek.isEmpty && later.isEmpty && finished.isEmpty;
}

RecurringGroups groupRecurring(List<Recurring> items) {
  int byDue(Recurring a, Recurring b) =>
      a.daysUntilDue.compareTo(b.daysUntilDue);
  List<Recurring> pick(bool Function(Recurring item) test) =>
      items.where(test).toList()..sort(byDue);

  return RecurringGroups(
    overdue: pick((i) => !i.finished && i.isOverdue),
    thisWeek: pick(
      (i) =>
          !i.finished &&
          !i.isOverdue &&
          i.daysUntilDue >= 0 &&
          i.daysUntilDue < _weekDays,
    ),
    later: pick(
      (i) => !i.finished && !i.isOverdue && i.daysUntilDue >= _weekDays,
    ),
    finished: pick((i) => i.finished),
  );
}
