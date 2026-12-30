import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart' show Json;
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/wealth/application/holding_form.dart';
import 'package:naseh/features/wealth/presentation/wealth_style.dart';

import '../../wealth_fixtures.dart';

void main() {
  group('parsing', () {
    test('quantity respects the decimals of the kind', () {
      expect(parseQuantity('10.5', decimals: 3), '10.5');
      expect(parseQuantity('١٠٫٥', decimals: 3), '10.5');
      expect(parseQuantity('10.5555', decimals: 3), isNull);
      expect(parseQuantity('10.5', decimals: 0), isNull);
      expect(parseQuantity('0', decimals: 3), isNull);
      expect(parseQuantity('0.000', decimals: 3), isNull);
      expect(parseQuantity('', decimals: 3), isNull);
    });

    test('quantity decimals per kind', () {
      expect(quantityDecimals(HoldingKind.gold), 3);
      expect(quantityDecimals(HoldingKind.gold, pound: true), 2);
      expect(quantityDecimals(HoldingKind.stock), 0);
      expect(quantityDecimals(HoldingKind.crypto), 8);
    });

    test('rate is written in percent and sent in basis points', () {
      expect(parseRateBp('27'), 2700);
      expect(parseRateBp('27.5'), 2750);
      expect(parseRateBp('27.05'), 2705);
      expect(parseRateBp('0'), isNull);
      expect(parseRateBp('101'), isNull);
      expect(parseRateBp('abc'), isNull);
    });

    test('a cost may be zero but never negative', () {
      expect(parseCost('0'), 0);
      expect(parseCost('12.5'), 1250);
      expect(parseCost('-5'), isNull);
    });
  });

  group('holding form', () {
    test('a gold purchase is sent with grams and a total cost', () {
      final form = const HoldingForm(
        kind: HoldingKind.gold,
        quantity: '30',
        costMode: CostMode.total,
        cost: '11400',
      );

      expect(validateHolding(form), isEmpty);
      expect(toHoldingBody(form), containsPair('goldForm', 'GRAMS'));
      expect(toHoldingBody(form), containsPair('karat', 21));
      expect(toHoldingBody(form), containsPair('totalCost', 1140000));
    });

    test('a stock needs a symbol and a whole number of shares', () {
      final form = const HoldingForm(
        kind: HoldingKind.stock,
        symbol: 'comi1!',
        quantity: '2.5',
      );

      final errors = validateHolding(form);

      expect(errors, contains(HoldingField.symbol));
      expect(errors, contains(HoldingField.quantity));
    });

    test('a stock symbol is upper-cased in the body', () {
      final form = const HoldingForm(
        kind: HoldingKind.stock,
        symbol: ' comi ',
        quantity: '40',
        cost: '72',
      );

      expect(validateHolding(form), isEmpty);
      expect(toHoldingBody(form), containsPair('symbol', 'COMI'));
      expect(toHoldingBody(form), containsPair('quantity', '40'));
      expect(toHoldingBody(form), containsPair('averageCost', 7200));
    });

    test('a real estate asset needs a name and a value', () {
      final errors = validateHolding(
        const HoldingForm(kind: HoldingKind.realEstate),
      );

      expect(errors, contains(HoldingField.name));
      expect(errors, contains(HoldingField.manualValue));
    });
  });

  group('trade form', () {
    final holding = Holding.fromJson(goldHoldingJson());

    test('sends exactly one of total and unit price', () {
      final total = TradeForm(
        holding: holding,
        type: TradeType.sell,
        quantity: '5',
        amount: '2000',
      );
      final unit = total.copyWith(amountMode: CostMode.perUnit);

      expect(toTradeBody(total), {'quantity': '5', 'totalAmount': 200000});
      expect(toTradeBody(unit), {'quantity': '5', 'unitPrice': 200000});
    });

    test('an account is sent only once one is chosen', () {
      final form = TradeForm(
        holding: holding,
        type: TradeType.buy,
        quantity: '5',
        amount: '2000',
      );

      expect(toTradeBody(form), isNot(contains('accountId')));
      expect(
        toTradeBody(form.copyWith(accountId: 'acc-1')),
        containsPair('accountId', 'acc-1'),
      );
    });

    test('empty fields are both reported', () {
      final errors = validateTrade(
        TradeForm(holding: holding, type: TradeType.buy),
      );

      expect(errors.keys, containsAll(TradeField.values));
    });
  });

  group('price alert form', () {
    test('a gold alert accepts only the karats and the pound', () {
      expect(
        validateAlert(const AlertForm(kind: PriceKind.gold, target: '3900')),
        isEmpty,
      );
      expect(
        validateAlert(
          const AlertForm(kind: PriceKind.gold, symbol: '22', target: '3900'),
        ),
        contains(AlertField.symbol),
      );
    });

    test('the target is required and sent in piastres', () {
      const form = AlertForm(kind: PriceKind.gold, target: '3900');

      expect(
        validateAlert(const AlertForm(kind: PriceKind.gold)),
        contains(AlertField.target),
      );
      expect(toAlertBody(form), {
        'kind': 'GOLD',
        'symbol': '21',
        'direction': 'BELOW',
        'target': 390000,
      });
    });
  });

  group('words and numbers', () {
    test('basis points read as percent', () {
      expect(formatBp(420), '4.2');
      expect(formatBp(2700), '27');
      expect(formatBp(1160), '11.6');
      expect(formatBp(5), '0.05');
      expect(signedBp(420), '\u200E+4.2%');
      expect(signedBp(-110), '\u200E−1.1%');
      expect(signedBp(0), '0%');
    });

    test('quantities lose trailing zeros', () {
      expect(plainQuantity('42.000'), '42');
      expect(plainQuantity('10.500'), '10.5');
      expect(plainQuantity('40'), '40');
    });

    test('counts follow Arabic number rules', () {
      expect(assetCount(1), 'أصل واحد');
      expect(assetCount(2), 'أصلين');
      expect(assetCount(3), '3 أصول');
      expect(assetCount(10), '10 أصول');
      expect(assetCount(11), '11 أصل');
      expect(alertCount(2), 'تنبيهين');
      expect(installmentCount(8), '8 أقساط');
    });
  });

  group('models', () {
    test('net worth reads the frame data', () {
      final worth = NetWorth.fromJson(netWorthJson());

      expect(worth.netWorth, 18640000);
      expect(worth.allocation.first.assetClass, AssetClass.gold);
      expect(worth.allocation.first.shareBp, 6678);
      expect(worth.liabilities, hasLength(3));
    });

    test('net worth keeps foreign liabilities in their own currency', () {
      final base = netWorthJson();
      final items = (base['liabilities']! as Json)['items'];
      final worth = NetWorth.fromJson({
        ...base,
        'otherCurrencyLiabilities': [
          {'currency': 'USD', 'total': 6500, 'items': items},
        ],
      });

      expect(worth.otherCurrencyLiabilities.single.currency, 'USD');
      expect(worth.otherCurrencyLiabilities.single.total, 6500);
      expect(worth.otherCurrencyLiabilities.single.items, hasLength(3));
    });

    test('gold keeps a missing price as null', () {
      final gold = GoldOverview.fromJson(goldJson(hasPrice: false));

      expect(gold.hasPrice, isFalse);
      expect(gold.asOf, isNull);
    });

    test('a certificate reads its terms', () {
      final holding = Holding.fromJson(nbeCertificate);

      expect(holding.certificate?.annualRateBp, 2700);
      expect(holding.certificate?.payoutFrequency, PayoutFrequency.monthly);
    });
  });
}
