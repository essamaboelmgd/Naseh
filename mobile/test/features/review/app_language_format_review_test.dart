import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';
import 'package:naseh/core/format/money.dart';
import 'package:naseh/core/localization/app_language.dart';
import 'package:naseh/core/localization/naseh_localizations.dart';

void main() {
  setUpAll(initializeFormatting);
  tearDown(() => useAppLanguage('ar'));

  test('dates, currencies and stored names follow the app language', () {
    final date = DateTime(2026, 4, 5);

    useAppLanguage('ar');
    expect(formatPattern('d MMMM y', date), contains('أبريل'));
    expect(currencyLabel('EGP'), 'ج.م');
    expect(storedName('أكل وطلبات'), 'أكل وطلبات');

    useAppLanguage('en');
    expect(formatPattern('d MMMM y', date), '5 April 2026');
    expect(currencyLabel('EGP'), 'EGP');
    expect(storedName('أكل وطلبات'), 'Food and dining');
  });
}
