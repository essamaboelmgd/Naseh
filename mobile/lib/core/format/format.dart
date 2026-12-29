import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart' show DateFormat, NumberFormat;
import '../localization/app_language.dart';

final _pounds = NumberFormat.decimalPattern('en')..maximumFractionDigits = 2;
final _count = NumberFormat.decimalPattern('en');

/// Arabic month and day names with Western digits, as the design writes them.
/// Must run before the first date is formatted.
Future<void> initializeFormatting() async {
  await initializeDateFormatting('ar_EG');
  DateFormat.useNativeDigitsByDefaultFor('ar_EG', false);
  DateFormat.useNativeDigitsByDefaultFor('ar', false);
}

/// Integer piastres to "599 ج.م", the same output as the web app.
String formatPiastres(int piastres) => tr(
  '${_pounds.format(piastres / 100)} ج.م',
  '${_pounds.format(piastres / 100)} EGP',
);

String formatDate(DateTime date) => formatPattern('d MMMM y', date.toLocal());

/// "+201012345678" → "010 1234 5678".
String formatPhone(String? phone) {
  if (phone == null) return '';
  final local = phone.startsWith('+20') ? '0${phone.substring(3)}' : phone;
  if (local.length != 11) return local;
  return '${local.substring(0, 3)} ${local.substring(3, 7)} ${local.substring(7)}';
}

/// Keeps a phone number in its own order inside an Arabic sentence.
String isolateLtr(String text) => '\u2066$text\u2069';

int daysUntil(DateTime end, {DateTime? now}) {
  final diff = end.difference(now ?? DateTime.now());
  return diff.isNegative ? 0 : (diff.inHours / 24).ceil();
}

/// A whole number with grouping: 1200 → "1,200".
String formatCount(int value) => _count.format(value);

/// 80 → "80%".
String formatPercent(int value) => '${formatCount(value)}%';

/// Joins short details into one line. Each part is isolated, so an Arabic name
/// inside an English line, or the reverse, never reorders its neighbours.
String joinDetails(Iterable<String> parts) =>
    parts.map((part) => '\u2068$part\u2069').join(' · ');
