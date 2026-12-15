import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';

import '../finance_fixtures.dart';

void main() {
  test('parses an account and knows what a card owes', () {
    final card = Account.fromJson(cardJson);
    expect(card.kind, AccountKind.creditCard);
    expect(card.isCreditCard, isTrue);
    expect(card.used, 1200000);
    expect(card.creditLimit, 5000000);
    expect(Account.fromJson(accountJson(balance: -5)).used, 5);
    expect(Account.fromJson(accountJson()).used, 0);
  });

  test('parses a transaction with its category and account', () {
    final tx = Transaction.fromJson(
      transactionJson(occurredAt: DateTime.utc(2026, 12, 14, 12)),
    );
    expect(tx.type, TransactionType.expense);
    expect(tx.category!.name, 'أكل وشرب');
    expect(tx.account.kind, AccountKind.bank);
    expect(tx.toAccount, isNull);
    expect(tx.occurredAt, DateTime.utc(2026, 12, 14, 12));
  });

  test('signs amounts from the point of view of the account', () {
    final expense = Transaction.fromJson(
      transactionJson(occurredAt: DateTime.utc(2026)),
    );
    expect(expense.signedAmount(), -18500);

    final income = Transaction.fromJson(
      transactionJson(type: 'INCOME', occurredAt: DateTime.utc(2026)),
    );
    expect(income.signedAmount(), 18500);

    final json = transactionJson(
      type: 'TRANSFER',
      fee: 500,
      occurredAt: DateTime.utc(2026),
    )..['toAccount'] = accountRefJson(cashJson);
    final transfer = Transaction.fromJson(json);
    expect(transfer.signedAmount(), -19000);
    expect(transfer.signedAmount(accountId: 'acc-cash'), 18500);
  });

  test('only expenses with something left can be refunded', () {
    final json = transactionJson(occurredAt: DateTime.utc(2026))
      ..['refundedAmount'] = 18500;
    expect(Transaction.fromJson(json).canRefund, isFalse);
    expect(
      Transaction.fromJson(
        transactionJson(occurredAt: DateTime.utc(2026)),
      ).canRefund,
      isTrue,
    );
  });

  test('parses the dashboard', () {
    final dashboard = Dashboard.fromJson(dashboardJson());
    expect(dashboard.spending.total, 4275000);
    expect(dashboard.spending.changePercent, 12);
    expect(dashboard.daily, hasLength(14));
    expect(dashboard.topCategories.first.share, 42);
    expect(dashboard.accounts.accounts, hasLength(3));
    expect(dashboard.recent, hasLength(3));
    expect(dashboard.period.days, 30);
    expect(dashboard.hasAccounts, isTrue);
    expect(Dashboard.fromJson(emptyDashboardJson()).hasAccounts, isFalse);
  });

  test('parses a page of transactions with its history limit', () {
    final page = TransactionPage.fromJson(
      transactionPageJson(sampleTransactions(), total: 80)
        ..['history'] = {
          'limitedFrom': '2026-09-15T00:00:00.000Z',
          'hiddenCount': 12,
        },
    );
    expect(page.items, hasLength(3));
    expect(page.total, 80);
    expect(page.history.hiddenCount, 12);
    expect(page.history.limitedFrom, DateTime.utc(2026, 9, 15));
  });

  test('parses the per-day totals, the last four digits and the fee quote', () {
    final page = TransactionPage.fromJson(
      transactionPageJson([
        transactionJson(
          occurredAt: DateTime(2026, 12, 14, 12),
          account: accountJson(last4: '1937'),
        ),
      ]),
    );
    expect(page.days.single.date, '2026-12-14');
    expect(page.days.single.net, -18500);
    expect(page.items.single.account.numberLast4, '1937');

    final fee = TransferFee.fromJson({
      'fee': 500,
      'rule': 'INSTAPAY',
      'rateBasisPoints': 10,
      'minFee': 500,
      'maxFee': 2000,
      'balanceAfter': 960000,
    });
    expect(fee.isInstapay, isTrue);
    expect(fee.rateBasisPoints, 10);
    expect(fee.maxFee, 2000);
    expect(fee.balanceAfter, 960000);
  });

  test('parses a split preview and finds a share by key', () {
    final preview = SplitPreview.fromJson({
      'subtotal': 10000,
      'taxAmount': 1400,
      'serviceAmount': 0,
      'total': 11400,
      'shares': [
        {'key': 'me', 'share': 5700},
        {'key': 'p1', 'share': 5700},
      ],
    });
    expect(preview.total, 11400);
    expect(preview.shareOf('p1'), 5700);
    expect(preview.shareOf('nobody'), isNull);
  });

  test('a filter compares by value and leaves out empty parts', () {
    const a = TransactionFilter(type: TransactionType.income, query: ' راتب ');
    const b = TransactionFilter(type: TransactionType.income, query: 'راتب');
    expect(a, b);
    expect(a.hashCode, b.hashCode);
    expect(const TransactionFilter().isActive, isFalse);
    expect(a.toQuery(page: 2), {
      'page': 2,
      'pageSize': transactionsPageSize,
      'type': 'INCOME',
      'q': 'راتب',
    });
  });
}
