import '../../../core/format/format.dart';

const _fewDaysMax = 10;

/// "يوم", "يومين", "3 أيام" or "12 يوم".
String dayCount(int days) => switch (days) {
  1 => 'يوم',
  2 => 'يومين',
  <= _fewDaysMax => '${formatCount(days)} أيام',
  _ => '${formatCount(days)} يوم',
};

/// "النهارده", "بكرة", "بعد 3 أيام" or "متأخر يومين".
String dueLabel(int daysUntilDue) {
  if (daysUntilDue == 0) return 'النهارده';
  if (daysUntilDue == 1) return 'بكرة';
  if (daysUntilDue > 0) return 'بعد ${dayCount(daysUntilDue)}';
  return 'متأخر ${dayCount(-daysUntilDue)}';
}
