import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../data/organizer_repository.dart';

DateTime _day(DateTime date) => DateTime(date.year, date.month, date.day);

String organizerDate(DateTime date, DateTime now, {bool withTime = false}) {
  final day = _day(date);
  final today = _day(now);
  final tomorrow = DateTime(today.year, today.month, today.day + 1);
  final yesterday = DateTime(today.year, today.month, today.day - 1);
  final label = day == today
      ? tr('النهارده', 'Today')
      : day == tomorrow
      ? tr('بكره', 'Tomorrow')
      : day == yesterday
      ? tr('امبارح', 'Yesterday')
      : formatPattern('d MMMM', date);
  return withTime ? '$label ${formatTime(date)}' : label;
}

String organizerSubtitle(OrganizerItem item, DateTime now) {
  final parts = <String>[
    if (item.amount != null)
      formatMoney(item.amount!, currency: item.currency ?? 'EGP'),
    if (item.dueAt != null)
      tr(
        'قبل ${organizerDate(item.dueAt!, now)}',
        'Due ${organizerDate(item.dueAt!, now)}',
      ),
  ];
  return parts.isEmpty ? tr('من غير ميعاد', 'No date') : parts.join(' · ');
}

bool isLaterDay(DateTime date, DateTime now) => _day(date).isAfter(_day(now));
