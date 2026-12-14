import 'package:intl/intl.dart' show DateFormat, NumberFormat;

final _pounds = NumberFormat.decimalPattern('ar_EG')..maximumFractionDigits = 2;
final _count = NumberFormat.decimalPattern('ar_EG');
final _date = DateFormat('d MMMM y', 'ar_EG');

/// Integer piastres to "٥٩٩ ج.م", the same output as the web app.
String formatPiastres(int piastres) => '${_pounds.format(piastres / 100)} ج.م';

String formatDate(DateTime date) => _date.format(date.toLocal());

/// "+201012345678" → "010 1234 5678".
String formatPhone(String? phone) {
  if (phone == null) return '';
  final local = phone.startsWith('+20') ? '0${phone.substring(3)}' : phone;
  if (local.length != 11) return local;
  return '${local.substring(0, 3)} ${local.substring(3, 7)} ${local.substring(7)}';
}

int daysUntil(DateTime end, {DateTime? now}) {
  final diff = end.difference(now ?? DateTime.now());
  return diff.isNegative ? 0 : (diff.inHours / 24).ceil();
}

/// A whole number in Arabic digits: 12 → "١٢".
String formatCount(int value) => _count.format(value);

/// 80 → "٨٠٪".
String formatPercent(int value) => '${formatCount(value)}٪';
