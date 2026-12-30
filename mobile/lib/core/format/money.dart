import 'package:intl/intl.dart' show NumberFormat;

import '../localization/app_language.dart';

const _maxPiastres = 1000000000000;
const _currencyLabels = {'EGP': 'ج.م', 'USD': r'$', 'EUR': '€', 'SAR': 'ر.س'};
final _number = NumberFormat.decimalPattern('en')..maximumFractionDigits = 2;

String currencyLabel(String code) =>
    inEnglish && (code == 'EGP' || code == 'SAR')
    ? code
    : _currencyLabels[code] ?? code;

/// Integer piastres to "1,200.5" with no currency.
String formatAmount(int piastres) =>
    _signInPlace(_number.format(piastres / 100));

/// "2:40م", the design's way of writing a time, or "2:40 PM".
String formatTime(DateTime moment) {
  final local = moment.toLocal();
  final hour = local.hour % 12 == 0 ? 12 : local.hour % 12;
  final minute = local.minute.toString().padLeft(2, '0');
  final morning = local.hour < 12;
  return tr(
    '$hour:$minute${morning ? 'ص' : 'م'}',
    '$hour:$minute ${morning ? 'AM' : 'PM'}',
  );
}

/// Keeps the minus on the left of the number inside Arabic text.
String _signInPlace(String amount) =>
    amount.startsWith('-') ? '\u200E$amount' : amount;

String formatMoney(int piastres, {String currency = 'EGP'}) =>
    '${formatAmount(piastres)} ${currencyLabel(currency)}';

/// Whole pounds, for a daily allowance where piastres would only be noise.
String formatWholeAmount(int piastres) =>
    _signInPlace(_number.format((piastres / 100).round()));

String formatWholeMoney(int piastres, {String currency = 'EGP'}) =>
    '${formatWholeAmount(piastres)} ${currencyLabel(currency)}';

/// "+50" for money in, "−50" for money out, "0" for nothing. The mark in front
/// keeps the sign on the left of the number inside Arabic text.
String formatSigned(int piastres) {
  if (piastres == 0) return formatAmount(0);
  return '\u200E${piastres > 0 ? '+' : '−'}${formatAmount(piastres.abs())}';
}

/// Piastres as plain text for an input: 18550 → "185.5".
String toInputText(int piastres) {
  final sign = piastres < 0 ? '-' : '';
  final abs = piastres.abs();
  final pounds = abs ~/ 100;
  final cents = abs % 100;
  if (cents == 0) return '$sign$pounds';
  final fraction = cents
      .toString()
      .padLeft(2, '0')
      .replaceFirst(RegExp(r'0$'), '');
  return '$sign$pounds.$fraction';
}

/// Western digits and a dot, whatever digits and separators were typed.
String normalizeNumberText(String text) => _normalizeDigits(text);

String _normalizeDigits(String text) {
  final buffer = StringBuffer();
  for (final unit in text.trim().runes) {
    if (unit >= 0x0660 && unit <= 0x0669) {
      buffer.writeCharCode(unit - 0x0660 + 0x30);
    } else if (unit >= 0x06F0 && unit <= 0x06F9) {
      buffer.writeCharCode(unit - 0x06F0 + 0x30);
    } else if (unit == 0x066B) {
      buffer.write('.');
    } else if (unit == 0x066C || unit == 0x2C || unit == 0x20 || unit == 0xA0) {
      continue;
    } else {
      buffer.writeCharCode(unit);
    }
  }
  return buffer.toString();
}

final _decimal = RegExp(r'^(\d+)(?:\.(\d{1,2}))?$');

int? _parseUnsigned(String normalized) {
  final match = _decimal.firstMatch(normalized);
  if (match == null) return null;
  final pounds = int.tryParse(match.group(1)!);
  if (pounds == null || pounds > _maxPiastres) return null;
  final cents = int.parse((match.group(2) ?? '').padRight(2, '0'));
  final piastres = pounds * 100 + cents;
  return piastres > _maxPiastres ? null : piastres;
}

/// What a person typed ("185", "١٨٥", "٢٫٥", "12,000") to piastres.
/// Null unless it is a positive amount.
int? parsePiastres(String text) {
  final piastres = _parseUnsigned(_normalizeDigits(text));
  return piastres == null || piastres <= 0 ? null : piastres;
}

/// Like [parsePiastres] but zero and negative amounts are fine, for balances.
int? parseSignedPiastres(String text) {
  var normalized = _normalizeDigits(text);
  final negative =
      normalized.startsWith('-') ||
      normalized.startsWith('−') ||
      normalized.startsWith('–');
  if (negative) normalized = normalized.substring(1);
  final piastres = _parseUnsigned(normalized);
  if (piastres == null) return null;
  return negative ? -piastres : piastres;
}

/// "36" or "٣٦" to 36; null for anything that is not a whole number.
int? parseWholeNumber(String text) => int.tryParse(_normalizeDigits(text));
