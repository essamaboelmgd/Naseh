import '../../../core/format/format.dart';
import '../../../core/localization/app_language.dart';

const _fewDaysMax = 10;

/// "يوم", "يومين", "3 أيام" or "12 يوم".
String dayCount(int days) => switch (days) {
  1 => tr('يوم', '1 day'),
  2 => tr('يومين', '2 days'),
  <= _fewDaysMax => tr('${formatCount(days)} أيام', '$days days'),
  _ => tr('${formatCount(days)} يوم', '$days days'),
};

/// "النهارده", "بكرة", "بعد 3 أيام" or "متأخر يومين".
String dueLabel(int daysUntilDue) {
  if (daysUntilDue == 0) return tr('النهارده', 'Today');
  if (daysUntilDue == 1) return tr('بكرة', 'Tomorrow');
  if (daysUntilDue > 0) {
    return tr(
      'بعد ${dayCount(daysUntilDue)}',
      'Due in ${dayCount(daysUntilDue)}',
    );
  }
  return tr(
    'متأخر ${dayCount(-daysUntilDue)}',
    'Overdue by ${dayCount(-daysUntilDue)}',
  );
}
