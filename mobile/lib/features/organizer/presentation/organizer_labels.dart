import 'package:intl/intl.dart';

import '../../../core/format/money.dart';
import '../data/organizer_repository.dart';

DateTime _day(DateTime date) => DateTime(date.year, date.month, date.day);

String organizerDate(DateTime date, DateTime now, {bool withTime = false}) {
  final day = _day(date);
  final today = _day(now);
  final tomorrow = DateTime(today.year, today.month, today.day + 1);
  final yesterday = DateTime(today.year, today.month, today.day - 1);
  final label = day == today
      ? 'النهارده'
      : day == tomorrow
      ? 'بكره'
      : day == yesterday
      ? 'امبارح'
      : DateFormat('d MMMM', 'ar_EG').format(date);
  return withTime ? '$label ${formatTime(date)}' : label;
}

String organizerSubtitle(OrganizerItem item, DateTime now) {
  final parts = <String>[
    if (item.amount != null)
      formatMoney(item.amount!, currency: item.currency ?? 'EGP'),
    if (item.dueAt != null) 'قبل ${organizerDate(item.dueAt!, now)}',
  ];
  return parts.isEmpty ? 'من غير ميعاد' : parts.join(' · ');
}

bool isLaterDay(DateTime date, DateTime now) => _day(date).isAfter(_day(now));
