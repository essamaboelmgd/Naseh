import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/money.dart';

void main() {
  group('parsePiastres', () {
    test('reads plain and Arabic digits', () {
      expect(parsePiastres('185'), 18500);
      expect(parsePiastres('١٨٥'), 18500);
      expect(parsePiastres(' ٢٠ '), 2000);
    });

    test('reads Arabic and Latin decimal separators', () {
      expect(parsePiastres('٢٫٥'), 250);
      expect(parsePiastres('2.5'), 250);
      expect(parsePiastres('0.07'), 7);
    });

    test('ignores thousands separators', () {
      expect(parsePiastres('12,000'), 1200000);
      expect(parsePiastres('١٢٬٠٠٠'), 1200000);
    });

    test('rejects anything that is not a positive amount', () {
      for (final text in ['', '0', '٠', '-5', 'abc', '1.234', '1..2', '5 ج']) {
        expect(parsePiastres(text), isNull, reason: text);
      }
      expect(parsePiastres('99999999999999'), isNull);
    });
  });

  group('parseSignedPiastres', () {
    test('allows zero and negatives', () {
      expect(parseSignedPiastres('0'), 0);
      expect(parseSignedPiastres('-٥٠٠'), -50000);
      expect(parseSignedPiastres('−1,200.5'), -120050);
      expect(parseSignedPiastres('300'), 30000);
    });

    test('rejects text and empty input', () {
      expect(parseSignedPiastres(''), isNull);
      expect(parseSignedPiastres('--5'), isNull);
      expect(parseSignedPiastres('x'), isNull);
    });
  });

  group('formatting', () {
    test('writes pounds in Western digits with a currency', () {
      expect(formatMoney(18500), '185 ج.م');
      expect(formatMoney(120050), '1,200.5 ج.م');
      expect(formatMoney(5000, currency: 'USD'), r'50 $');
    });

    test('writes a daily allowance in whole pounds', () {
      expect(formatWholeAmount(133333), '1,333');
      expect(formatWholeMoney(98350), '984 ج.م');
    });

    test('signs money in and out', () {
      expect(formatSigned(5000), '\u200E+50');
      expect(formatSigned(-5000), '\u200E−50');
      expect(formatSigned(0), '0');
    });

    test('turns piastres back into editable text', () {
      expect(toInputText(18550), '185.5');
      expect(toInputText(18507), '185.07');
      expect(toInputText(18500), '185');
      expect(toInputText(-250), '-2.5');
      expect(parsePiastres(toInputText(12345)), 12345);
    });
  });
}
