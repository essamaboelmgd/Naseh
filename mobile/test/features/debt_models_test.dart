import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/split_models.dart';

import '../debt_fixtures.dart';
import '../finance_fixtures.dart';

void main() {
  test('a person carries aliases and the balance in each currency', () {
    final person = Person.fromJson(personJson(lent: 150000, borrowed: 40000));

    expect(person.name, 'علي');
    expect(person.aliases, ['ألو']);
    expect(person.balance.lent, 150000);
    expect(person.balance.net, 110000);
    expect(person.balance.otherCurrencies, isEmpty);
  });

  test('a debt knows what is paid, left and its status', () {
    final debt = Debt.fromJson(
      debtJson(amount: 50000, paid: 20000, status: 'PARTIAL'),
    );

    expect(debt.remaining, 30000);
    expect(debt.paidPercent, 40);
    expect(debt.status, DebtStatus.partial);
    expect(debt.direction, DebtDirection.lent);
    expect(debt.isSettled, isFalse);
  });

  test('a debt list reads its summary', () {
    final list = DebtList.fromJson(debtListJson(sampleDebts()));

    expect(list.items, hasLength(4));
    expect(list.summary.net, -90000);
    expect(list.summary.highDebt, isTrue);
    expect(list.summary.overdueCount, 1);
  });

  test('debt detail lists its payments', () {
    final detail = DebtDetail.fromJson(
      debtDetailJson(debtJson(amount: 50000, paid: 20000)),
    );

    expect(detail.payments.single.amount, 20000);
    expect(detail.payments.single.transactionId, 'tx-pay');
  });

  test('a statement has entries with a running balance per currency', () {
    final statement = PersonStatement.fromJson(statementJson());
    final egp = statement.currencies.single;

    expect(egp.entries.map((e) => e.runningBalance), [100000, 80000, 130000]);
    expect(egp.entries[1].kind, StatementKind.payment);
    expect(egp.totals.receivedBack, 20000);
  });

  test('a split reads its shares, items and claimed state', () {
    final split = SplitDetail.fromJson(splitDetailJson());

    expect(split.total, 151200);
    expect(split.method, SplitMethod.items);
    expect(split.participants.map((p) => p.isMe), [true, false, false]);
    expect(split.participants[1].isClaimed, isTrue);
    expect(split.participants[2].isSettled, isTrue);
    expect(split.items.single.lineTotal, 120000);
    expect(split.publicUrlPath, '/s/tok1234567890');
  });

  test('a debt transaction carries its debt and money direction', () {
    final json = {
      ...transactionJson(
        type: 'DEBT_OUT',
        amount: 100000,
        occurredAt: DateTime(2026, 12, 1),
      ),
      'debt': {'id': 'debt-1', 'personName': 'علي', 'direction': 'LENT'},
    };
    final transaction = Transaction.fromJson(json);

    expect(transaction.isDebt, isTrue);
    expect(transaction.debt?.direction, DebtDirection.lent);
    expect(transaction.signedAmount(), -100000);
    expect(transaction.canRefund, isFalse);
  });

  test('the dashboard reads its debts and tolerates their absence', () {
    expect(Dashboard.fromJson(dashboardJson()).debts.lent, 210000);
    final without = {...dashboardJson()}..remove('debts');
    expect(Dashboard.fromJson(without).debts.isEmpty, isTrue);
  });

  test('debt reasons read in Arabic', () {
    const reasons = {
      'ABOVE_REMAINING': 'المبلغ أكبر من الباقي.',
      'HAS_DEBTS': 'الشخص ده عليه ديون، امسحها الأول.',
      'SAME_PERSON': 'اختار شخص تاني.',
      'MANAGED_BY_DEBT': 'العملية دي تبع دين، عدّلها من الديون.',
    };
    reasons.forEach((reason, text) {
      expect(ApiException(409, 'CONFLICT', {'reason': reason}).message, text);
    });
  });
}
