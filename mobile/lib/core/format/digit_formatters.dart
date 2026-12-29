import 'package:flutter/services.dart';

import 'money.dart';

/// Turns Arabic digits into Western ones as they are typed, so a phone number,
/// code or balance works from an Arabic keyboard too.
class WesternDigitsFormatter extends TextInputFormatter {
  const WesternDigitsFormatter();

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final typed = newValue.text;
    final text = normalizeNumberText(typed);
    if (text == typed) return newValue;
    final caret = newValue.selection.extentOffset;
    final offset = caret < 0
        ? text.length
        : normalizeNumberText(typed.substring(0, caret)).length;
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: offset),
    );
  }
}

/// Digits only, up to [length], typed from any keyboard.
List<TextInputFormatter> digitFormatters(int length) => [
  const WesternDigitsFormatter(),
  FilteringTextInputFormatter.digitsOnly,
  LengthLimitingTextInputFormatter(length),
];
