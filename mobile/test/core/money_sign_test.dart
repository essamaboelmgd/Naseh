import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/money.dart';

void main() {
  test('a negative amount keeps its minus on the left in Arabic text', () {
    expect(formatAmount(-62200), '\u200E-622');
    expect(formatWholeAmount(-62240), '\u200E-622');
    expect(formatMoney(-62200), startsWith('\u200E-622 '));
  });

  test('a positive amount has no hidden mark', () {
    expect(formatAmount(62200), '622');
  });
}
