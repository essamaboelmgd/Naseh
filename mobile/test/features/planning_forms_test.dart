import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/accounts/application/account_form.dart';
import 'package:naseh/features/budgets/application/budget_form.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/recurring/application/recurring_form.dart';

import '../finance_fixtures.dart';
import '../planning_fixtures.dart';

void main() {
  group('budget form', () {
    const valid = BudgetForm(
      name: 'أكل',
      amount: '٤٠٠٠',
      categoryIds: {'cat-food'},
    );

    test('needs a name, an amount and a category', () {
      final errors = validateBudget(const BudgetForm());

      expect(errors.keys, containsAll(BudgetField.values));
    });

    test('a valid form has no errors', () {
      expect(validateBudget(valid), isEmpty);
    });

    test('an amount in Arabic digits is sent in piastres', () {
      final body = toBudgetBody(valid);

      expect(body, {
        'name': 'أكل',
        'amount': 400000,
        'period': 'MONTHLY',
        'categoryIds': ['cat-food'],
        'alertPercent': 80,
      });
    });

    test('toggling a category adds then removes it', () {
      final added = valid.toggleCategory('cat-transport');
      expect(added.categoryIds, {'cat-food', 'cat-transport'});
      expect(added.toggleCategory('cat-food').categoryIds, {'cat-transport'});
      expect(valid.categoryIds, {'cat-food'});
    });

    test('editing starts from the saved budget', () {
      final form = BudgetForm.editing(
        Budget.fromJson(budgetJson(period: 'WEEKLY')),
      );

      expect(form.amount, '4000');
      expect(form.period, BudgetPeriod.weekly);
      expect(form.categoryIds, {'cat-food'});
    });
  });

  group('recurring form', () {
    final due = DateTime(2026, 12, 26);

    test('needs a name and an amount', () {
      final errors = validateRecurring(RecurringForm(nextDueDate: due));

      expect(errors.keys, [RecurringField.name, RecurringField.amount]);
    });

    test('an installment needs a total count', () {
      final form = RecurringForm(
        nextDueDate: due,
        kind: RecurringKind.installment,
        name: 'موبايل',
        amount: '1500',
      );

      expect(validateRecurring(form).keys, [RecurringField.totalInstallments]);
      expect(validateRecurring(form.copyWith(totalInstallments: '0')).keys, [
        RecurringField.totalInstallments,
      ]);
      expect(validateRecurring(form.copyWith(totalInstallments: '601')).keys, [
        RecurringField.totalInstallments,
      ]);
      expect(
        validateRecurring(form.copyWith(totalInstallments: '١٢')),
        isEmpty,
      );
    });

    test('a bill never sends an installment count', () {
      final body = toCreateRecurringBody(
        RecurringForm(
          nextDueDate: due,
          name: 'كهرباء',
          amount: '٤٥٠٫٥',
          totalInstallments: '12',
        ),
      );

      expect(body['amount'], 45050);
      expect(body.containsKey('totalInstallments'), isFalse);
      expect(body['kind'], 'BILL');
      expect(body['nextDueDate'], '2026-12-26');
      expect(body['accountId'], isNull);
    });

    test('an installment sends its count and chosen account', () {
      final body = toCreateRecurringBody(
        RecurringForm(
          nextDueDate: due,
          kind: RecurringKind.installment,
          name: 'موبايل',
          amount: '1500',
          accountId: 'acc-1',
          totalInstallments: '١٢',
        ),
      );

      expect(body['totalInstallments'], 12);
      expect(body['accountId'], 'acc-1');
      expect(body['amount'], 150000);
    });

    test('an update never sends the kind', () {
      final form = RecurringForm.editing(
        Recurring.fromJson(sampleRecurring().last),
      );

      final body = toUpdateRecurringBody(form);

      expect(body.containsKey('kind'), isFalse);
      expect(body['totalInstallments'], 12);
    });

    test('a suggestion pre-fills the form as a subscription', () {
      final form = RecurringForm.suggested(
        RecurringSuggestion.fromJson(suggestionJson()),
      );

      expect(form.kind, RecurringKind.subscription);
      expect(form.name, 'سبوتيفاي');
      expect(form.amount, '99');
      expect(form.accountId, 'acc-1');
      expect(form.nextDueDate, DateTime(2027, 1, 2));
    });

    test('the pay body carries the account and amount shown', () {
      expect(toPayBody(accountId: 'acc-1', amount: 45000), {
        'accountId': 'acc-1',
        'amount': 45000,
      });
    });
  });

  group('card fields on the account form', () {
    const card = AccountForm(kind: AccountKind.creditCard, name: 'كارت');

    test('are optional', () {
      expect(validateAccount(card), isEmpty);
    });

    test('days must be 1 to 28', () {
      final errors = validateAccount(
        card.copyWith(
          statementDay: '29',
          dueDay: '0',
          minPaymentPercent: '101',
        ),
      );

      expect(errors.keys, [
        AccountField.statementDay,
        AccountField.dueDay,
        AccountField.minPaymentPercent,
      ]);
    });

    test('are sent for a card, in Arabic digits too', () {
      final body = toCreateAccountBody(
        card.copyWith(statementDay: '٢٠', dueDay: '10', minPaymentPercent: '٥'),
      );

      expect(body['statementDay'], 20);
      expect(body['dueDay'], 10);
      expect(body['minPaymentPercent'], 5);
    });

    test('are left out for other accounts', () {
      final body = toCreateAccountBody(
        const AccountForm(name: 'بنك', statementDay: '5'),
      );

      expect(body.containsKey('statementDay'), isFalse);
    });

    test('editing a card starts from its saved days', () {
      final form = AccountForm.editing(Account.fromJson(cardJson));

      expect(form.statementDay, '20');
      expect(form.dueDay, '10');
      expect(form.minPaymentPercent, '5');
    });
  });
}
