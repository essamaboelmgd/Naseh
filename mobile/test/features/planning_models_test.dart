import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/recurring/application/due_label.dart';
import 'package:naseh/features/recurring/application/recurring_groups.dart';

import '../finance_fixtures.dart';
import '../planning_fixtures.dart';

void main() {
  group('budgets', () {
    test('a budget parses its period, status and range', () {
      final budget = Budget.fromJson(
        budgetJson(status: 'NEAR', period: 'WEEKLY'),
      );

      expect(budget.period, BudgetPeriod.weekly);
      expect(budget.status, BudgetStatus.near);
      expect(budget.categories.single.name, 'أكل وشرب');
      expect(budget.rangeEnd.isAfter(budget.rangeStart), isTrue);
      expect(budget.remaining, 250000);
      expect(budget.isOver, isFalse);
    });

    test('a list carries the summary', () {
      final list = BudgetList.fromJson(budgetListJson(sampleBudgets()));

      expect(list.budgets, hasLength(3));
      expect(list.summary.totalBudgeted, 550000);
      expect(list.summary.totalSpent, 303000);
    });

    test('a detail has six periods and its matching transactions', () {
      final detail = BudgetDetail.fromJson(budgetDetailJson(budgetJson()));

      expect(detail.history, hasLength(6));
      expect(
        detail.history.first.start.isBefore(detail.history.last.start),
        isTrue,
      );
      expect(detail.transactions, hasLength(2));
    });

    test('a period over its limit is flagged', () {
      final detail = BudgetDetail.fromJson(
        budgetDetailJson(budgetJson(amount: 300000)),
      );

      expect(detail.history.map((p) => p.isOver), [
        false,
        false,
        true,
        true,
        true,
        true,
      ]);
    });
  });

  group('recurring', () {
    test('an installment carries its progress', () {
      final item = Recurring.fromJson(sampleRecurring().last);

      expect(item.kind, RecurringKind.installment);
      expect(item.installment!.paidCount, 3);
      expect(item.installment!.total, 12);
      expect(item.lastOccurrence!.status, OccurrenceStatus.paid);
      expect(item.nextDueDate, DateTime(2027, 1, 3));
    });

    test('a bill has no installment and may have no account', () {
      final item = Recurring.fromJson({...recurringJson(), 'account': null});

      expect(item.installment, isNull);
      expect(item.account, isNull);
      expect(item.status, RecurringStatus.upcoming);
    });

    test('the list parses its summary', () {
      final list = RecurringList.fromJson(recurringListJson(sampleRecurring()));

      expect(list.items, hasLength(4));
      expect(list.summary.overdueCount, 1);
    });

    test('a suggestion keeps the account and frequency', () {
      final suggestion = RecurringSuggestion.fromJson(suggestionJson());

      expect(suggestion.frequency, RecurringFrequency.monthly);
      expect(suggestion.accountId, 'acc-1');
      expect(suggestion.categoryId, isNull);
    });

    test('an action may come back without an occurrence', () {
      final action = RecurringAction.fromJson({
        'recurring': recurringJson(),
        'occurrence': null,
        'transaction': null,
      });

      expect(action.occurrence, isNull);
    });
  });

  group('credit cards', () {
    test('a card summary parses dates and utilization', () {
      final card = CardSummary.fromJson(cardSummaryJson());

      expect(card.owed, 1200000);
      expect(card.utilizationPercent, 24);
      expect(card.dueDate, DateTime(2027, 1, 10));
      expect(card.daysUntilDue, 27);
    });

    test('a card without a limit or dates still parses', () {
      final card = CardSummary.fromJson({
        ...cardSummaryJson(),
        'creditLimit': null,
        'available': null,
        'utilizationPercent': null,
        'statementDate': null,
        'dueDate': null,
        'daysUntilDue': null,
      });

      expect(card.available, isNull);
      expect(card.dueDate, isNull);
    });

    test('an account reads its statement and due days', () {
      final account = Account.fromJson(cardJson);

      expect(account.statementDay, 20);
      expect(account.dueDay, 10);
      expect(account.minPaymentPercent, 5);
    });
  });

  group('dashboard', () {
    test('carries upcoming payments and budgets', () {
      final dashboard = Dashboard.fromJson(dashboardJson());

      expect(dashboard.upcoming, hasLength(3));
      expect(dashboard.budgets, hasLength(3));
    });

    test('an older response without them reads as empty', () {
      final json = dashboardJson()
        ..remove('upcoming')
        ..remove('budgets');
      final dashboard = Dashboard.fromJson(json);

      expect(dashboard.upcoming, isEmpty);
      expect(dashboard.budgets, isEmpty);
    });
  });

  group('dueLabel', () {
    test('names today and tomorrow', () {
      expect(dueLabel(0), 'النهارده');
      expect(dueLabel(1), 'بكرة');
    });

    test('counts days ahead in Western digits', () {
      expect(dueLabel(2), 'بعد يومين');
      expect(dueLabel(3), 'بعد 3 أيام');
      expect(dueLabel(10), 'بعد 10 أيام');
      expect(dueLabel(15), 'بعد 15 يوم');
    });

    test('says how late an overdue payment is', () {
      expect(dueLabel(-1), 'متأخر يوم');
      expect(dueLabel(-2), 'متأخر يومين');
      expect(dueLabel(-5), 'متأخر 5 أيام');
      expect(dueLabel(-30), 'متأخر 30 يوم');
    });
  });

  group('groupRecurring', () {
    test('splits into overdue, this week, later and finished', () {
      final items = [
        ...sampleRecurring(),
        recurringJson(
          id: 'rec-done',
          name: 'قسط خلص',
          status: 'FINISHED',
          finished: true,
          daysUntilDue: 40,
        ),
        recurringJson(id: 'rec-today', daysUntilDue: 0, status: 'DUE_SOON'),
        recurringJson(id: 'rec-week-edge', daysUntilDue: 7),
      ].map(Recurring.fromJson).toList();

      final groups = groupRecurring(items);

      expect(groups.overdue.map((i) => i.id), ['rec-internet']);
      expect(groups.thisWeek.map((i) => i.id), ['rec-today', 'rec-netflix']);
      expect(groups.later.map((i) => i.id), [
        'rec-week-edge',
        'rec-electricity',
        'rec-phone',
      ]);
      expect(groups.finished.map((i) => i.id), ['rec-done']);
    });

    test('an empty list is empty', () {
      expect(groupRecurring(const []).isEmpty, isTrue);
    });
  });
}
