import 'package:intl/intl.dart' show DateFormat;

import '../../../core/localization/app_language.dart';
import '../../finance/data/finance_models.dart';

class DayGroup {
  const DayGroup({required this.day, required this.items});

  final DateTime day;
  final List<Transaction> items;
}

DateTime _dayOf(DateTime moment) {
  final local = moment.toLocal();
  return DateTime(local.year, local.month, local.day);
}

/// "2026-12-14", the way the API names a calendar day.
String dayKey(DateTime day) => DateFormat('yyyy-MM-dd', 'en').format(day);

/// Keeps the API's newest-first order and starts a new group whenever the local day changes.
List<DayGroup> groupByDay(List<Transaction> transactions) {
  final groups = <DayGroup>[];
  for (final transaction in transactions) {
    final day = _dayOf(transaction.occurredAt);
    if (groups.isNotEmpty && groups.last.day == day) {
      groups.last.items.add(transaction);
    } else {
      groups.add(DayGroup(day: day, items: [transaction]));
    }
  }
  return groups;
}

/// "النهارده · الأحد 14 ديسمبر" / "أمس" / "السبت 12 ديسمبر".
String dayLabel(DateTime day, {DateTime? now}) {
  final today = _dayOf(now ?? DateTime.now());
  final days = DateTime.utc(
    today.year,
    today.month,
    today.day,
  ).difference(DateTime.utc(day.year, day.month, day.day)).inDays;
  if (days == 1) return tr('أمس', 'Yesterday');
  final date = formatPattern('EEEE d MMMM', day);
  return days == 0 ? tr('النهارده · $date', 'Today · $date') : date;
}
