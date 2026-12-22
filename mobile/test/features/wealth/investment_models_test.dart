import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/data/investment_type_models.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/wealth/application/holding_form.dart';
import 'package:naseh/features/wealth/application/investment_types_provider.dart';
import 'package:naseh/features/wealth/application/yield_rules.dart';

import '../../wealth_fixtures.dart';

void main() {
  group('holding parsing', () {
    test('reads a yield product with its terms and interest handling', () {
      final holding = Holding.fromJson(thndrProduct);

      expect(holding.kind, HoldingKind.yieldProduct);
      expect(holding.kind.earnsRate, isTrue);
      expect(holding.valueSource, ValueSource.rate);
      expect(holding.yieldHandling, YieldHandling.payout);
      expect(holding.payoutAccountId, 'acc-1');
      expect(holding.investmentTypeId, 'type-thndr');
      expect(holding.platform, 'Thndr');
      final product = holding.yieldProduct!;
      expect(product.payoutFrequency, PayoutFrequency.monthly);
      expect(product.nextPeriodDate, DateTime(2027, 1, 15));
      expect(product.nextPeriodInterest, 166667);
      expect(product.accruedInterest, 82192);
    });

    test('reads a daily schedule', () {
      final product = YieldProduct.fromJson(
        yieldProductJson(
          payoutFrequency: 'DAILY',
          nextPeriodDate: null,
          nextPeriodInterest: null,
        ),
      );

      expect(product.payoutFrequency, PayoutFrequency.daily);
      expect(product.nextPeriodDate, isNull);
      expect(product.nextPeriodInterest, isNull);
    });

    test('unknown enum values from a newer server do not break parsing', () {
      final holding = Holding.fromJson({
        ...holdingJson(kind: 'BOND'),
        'valueSource': 'MODEL',
        'yieldHandling': 'SWEEP',
        'yieldProduct': yieldProductJson(payoutFrequency: 'WEEKLY'),
      });

      expect(holding.kind, HoldingKind.other);
      expect(holding.valueSource, isNull);
      expect(holding.yieldHandling, YieldHandling.manual);
      expect(holding.yieldProduct!.payoutFrequency, isNull);
    });

    test('an older payload without the new fields still reads', () {
      final holding = Holding.fromJson(holdingJson());

      expect(holding.yieldHandling, YieldHandling.manual);
      expect(holding.yieldProduct, isNull);
      expect(holding.investmentTypeId, isNull);
    });
  });

  group('investment types', () {
    test('parses the catalogue and skips kinds this build does not know', () {
      final types = parseInvestmentTypes({
        'types': [
          ...investmentCatalogue,
          investmentTypeJson(id: 'type-x', kind: 'BOND', nameAr: 'سندات'),
          investmentTypeJson(
            id: 'type-y',
            kind: 'YIELD_PRODUCT',
            nameAr: 'منتج',
            payoutOptions: ['DAILY', 'HOURLY'],
          ),
        ],
      });

      expect(types.map((type) => type.id), isNot(contains('type-x')));
      final certificate = types.firstWhere((type) => type.id == 'type-nbe3');
      expect(certificate.kind, HoldingKind.certificate);
      expect(certificate.defaultAnnualRateBp, 2700);
      expect(certificate.name(english: true), 'NBE 3-year certificate');
      expect(types.firstWhere((type) => type.id == 'type-y').payoutOptions, [
        PayoutFrequency.daily,
      ]);
    });

    test('groups types under kinds in the order the flow lists them', () {
      final groups = groupInvestmentTypes(
        parseInvestmentTypes({'types': investmentCatalogue}),
      );

      expect(groups.map((group) => group.$1), investmentKindOrder);
      final funds = groups.firstWhere((g) => g.$1 == HoldingKind.fund).$2;
      expect(funds.single.id, 'type-egx30');
      expect(groups.firstWhere((g) => g.$1 == HoldingKind.gold).$2, isEmpty);
    });
  });

  group('yield rules', () {
    test('a product accrues daily or monthly; a certificate never daily', () {
      expect(payoutChoices(HoldingKind.yieldProduct), [
        PayoutFrequency.daily,
        PayoutFrequency.monthly,
      ]);
      expect(
        payoutChoices(HoldingKind.certificate),
        isNot(contains(PayoutFrequency.daily)),
      );
    });

    test('a type narrows the schedules to the ones it offers', () {
      final type = parseInvestmentTypes({
        'types': investmentCatalogue,
      }).firstWhere((type) => type.id == 'type-nbe3');

      expect(payoutChoices(HoldingKind.certificate, type), [
        PayoutFrequency.monthly,
        PayoutFrequency.quarterly,
        PayoutFrequency.atMaturity,
      ]);
    });

    test('handling choices follow the schedule', () {
      expect(
        yieldHandlingChoices(HoldingKind.yieldProduct, PayoutFrequency.daily),
        [YieldHandling.compound],
      );
      expect(
        yieldHandlingChoices(
          HoldingKind.certificate,
          PayoutFrequency.atMaturity,
        ),
        [YieldHandling.payout, YieldHandling.manual],
      );
      expect(
        yieldHandlingChoices(HoldingKind.stock, PayoutFrequency.monthly),
        isEmpty,
      );
    });

    test(
      'switching to a daily product moves paid-out interest to compound',
      () {
        final form = const HoldingForm(
          kind: HoldingKind.yieldProduct,
          yieldHandling: YieldHandling.payout,
        ).withPayout(PayoutFrequency.daily);

        expect(form.yieldHandling, YieldHandling.compound);
      },
    );
  });

  group('rate holding body', () {
    final product = HoldingForm(
      kind: HoldingKind.yieldProduct,
      name: 'عائد يومي على Thndr',
      principal: '50000',
      rate: '20',
      startDate: DateTime(2026, 12, 1),
      payout: PayoutFrequency.monthly,
      investmentTypeId: 'type-thndr',
      yieldHandling: YieldHandling.payout,
    );

    test('paid-out interest needs the receiving account', () {
      expect(validateHolding(product), contains(HoldingField.payoutAccount));
      expect(
        validateHolding(product.copyWith(payoutAccountId: () => 'acc-1')),
        isEmpty,
      );
    });

    test('a product sends its terms, handling, account and type', () {
      final body = toHoldingBody(
        product.copyWith(payoutAccountId: () => 'acc-1'),
      );

      expect(body, {
        'kind': 'YIELD_PRODUCT',
        'name': 'عائد يومي على Thndr',
        'principal': 5000000,
        'annualRateBp': 2000,
        'startDate': '2026-12-01',
        'payoutFrequency': 'MONTHLY',
        'yieldHandling': 'PAYOUT',
        'payoutAccountId': 'acc-1',
        'note': null,
        'investmentTypeId': 'type-thndr',
      });
    });

    test('an edit clears the account when interest is no longer paid out', () {
      final update = toHoldingUpdate(
        product.copyWith(
          yieldHandling: YieldHandling.compound,
          payoutAccountId: () => 'acc-1',
        ),
      );

      expect(update['yieldHandling'], 'COMPOUND');
      expect(update.containsKey('payoutAccountId'), isTrue);
      expect(update['payoutAccountId'], isNull);
      expect(update.containsKey('endDate'), isFalse);
    });

    test('starting from a type fills its name, rate and first schedule', () {
      final type = parseInvestmentTypes({
        'types': investmentCatalogue,
      }).firstWhere((type) => type.id == 'type-thndr');
      final form = HoldingForm.start(
        HoldingKind.yieldProduct,
        type: type,
        english: false,
        today: DateTime(2026, 12, 22),
      );

      expect(form.name, 'عائد يومي على Thndr');
      expect(form.rate, '20');
      expect(form.payout, PayoutFrequency.daily);
      expect(form.yieldHandling, YieldHandling.compound);
      expect(form.startDate, DateTime(2026, 12, 22));
    });
  });
}
