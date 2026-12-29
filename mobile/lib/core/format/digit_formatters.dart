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
    final text = normalizeNumberText(newValue.text);
    if (text == newValue.text) return newValue;
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: text.length),
    );
  }
}

/// Digits only, up to [length], typed from any keyboard.
List<TextInputFormatter> digitFormatters(int length) => [
  const WesternDigitsFormatter(),
  FilteringTextInputFormatter.digitsOnly,
  LengthLimitingTextInputFormatter(length),
];
