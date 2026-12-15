import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/debts/application/debt_form.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/splits/application/split_form.dart';

import '../debt_fixtures.dart';

void main() {
  group('debt form', () {
    const valid = DebtForm(personId: 'per-1', amount: '١٠٠', title: 'سلفة');

    test('asks for a person, an amount and a reason', () {
      final errors = validateDebt(const DebtForm());

      expect(errors.keys, containsAll(DebtField.values));
      expect(validateDebt(valid), isEmpty);
    });

    test('the create body holds only what was filled', () {
      final body = toCreateDebtBody(
        valid.copyWith(
          direction: DebtDirection.borrowed,
          dueDate: DateTime(2026, 12, 25),
          groupName: ' الشغل ',
        ),
      );

      expect(body, {
        'personId': 'per-1',
        'direction': 'BORROWED',
        'amount': 10000,
        'title': 'سلفة',
        'dueAt': '2026-12-25',
        'groupName': 'الشغل',
        'includeInNetWorth': true,
      });
    });

    test('an account is sent only when chosen', () {
      expect(
        toCreateDebtBody(valid.copyWith(accountId: 'acc-1'))['accountId'],
        'acc-1',
      );
      expect(toCreateDebtBody(valid).containsKey('accountId'), isFalse);
    });

    test('an update clears the date and skips an unchanged amount', () {
      final form = DebtForm.editing(
        Debt.fromJson(debtJson(daysUntilDue: null)),
      );
      final body = toUpdateDebtBody(form);

      expect(body['dueAt'], isNull);
      expect(body.containsKey('dueAt'), isTrue);
      expect(body.containsKey('amount'), isFalse);
      expect(toUpdateDebtBody(form.copyWith(amount: '2000'))['amount'], 200000);
    });
  });

  group('payment form', () {
    final now = DateTime(2026, 12, 14, 9);

    test('starts on the whole remaining amount', () {
      final form = PaymentForm.fullRemaining(35000, now: now);

      expect(form.amount, '350');
      expect(validatePayment(form), isEmpty);
    });

    test('refuses more than what is left', () {
      final form = PaymentForm(
        remaining: 35000,
        amount: '351',
        date: dateOnly(now),
      );

      expect(
        validatePayment(form)[PaymentField.amount],
        'المبلغ أكبر من الباقي.',
      );
    });

    test('sends a date only when it is not today', () {
      final today = PaymentForm.fullRemaining(1000, now: now);
      final earlier = PaymentForm(
        remaining: 1000,
        amount: '10',
        date: DateTime(2026, 12, 1),
      );

      expect(toPayDebtBody(today, now: now), {'amount': 1000});
      expect(
        toPayDebtBody(earlier, now: now).containsKey('occurredAt'),
        isTrue,
      );
    });
  });

  test('aliases split on commas and new lines', () {
    expect(parseAliases('ألو، علّوش,\nعلي'), ['ألو', 'علّوش', 'علي']);
    expect(toPersonBody(const PersonForm(name: ' علي ', aliases: 'ألو')), {
      'name': 'علي',
      'phone': null,
      'note': null,
      'aliases': ['ألو'],
    });
  });

  group('split builder', () {
    const ali = ParticipantDraft(key: 'p1', name: 'علي');
    const sara = ParticipantDraft(key: 'p2', name: 'سارة');
    const base = SplitDraft(
      title: 'عشا',
      participants: [ParticipantDraft.me, ali, sara],
    );

    test('the preview body of an equal split sends the amount and rates', () {
      final body = toPreviewSplitBody(
        base.copyWith(
          subtotal: '100',
          taxPercent: '14',
          servicePercent: '12.5',
        ),
      )!;

      expect(body['method'], 'EQUAL');
      expect(body['subtotal'], 10000);
      expect(body['taxPercent'], 14);
      expect(body['servicePercent'], 12.5);
      expect(body.containsKey('items'), isFalse);
      expect((body['participants']! as List).map((p) => (p as Map)['key']), [
        meKey,
        'p1',
        'p2',
      ]);
    });

    test('the preview body of an item split drops unusable items', () {
      final body = toPreviewSplitBody(
        base.copyWith(
          method: SplitMethod.items,
          items: const [
            ItemDraft(
              key: 'i0',
              name: 'بيتزا',
              price: '100',
              quantity: 2,
              assignees: {meKey, 'p1', 'gone'},
            ),
            ItemDraft(key: 'i1', name: 'مية', price: '', assignees: {'p2'}),
            ItemDraft(key: 'i2', name: 'عصير', price: '10'),
          ],
        ),
      )!;

      expect(body.containsKey('subtotal'), isFalse);
      expect(body['items'], [
        {
          'name': 'بيتزا',
          'price': 10000,
          'quantity': 2,
          'assignees': [meKey, 'p1'],
        },
      ]);
    });

    test(
      'there is nothing to preview without an amount or a second person',
      () {
        expect(toPreviewSplitBody(base), isNull);
        expect(
          toPreviewSplitBody(
            const SplitDraft(subtotal: '100').copyWith(title: 'عشا'),
          ),
          isNull,
        );
        expect(
          toPreviewSplitBody(base.copyWith(method: SplitMethod.items)),
          isNull,
        );
      },
    );

    test('removing a person drops them from every item', () {
      final draft = base
          .copyWith(
            items: const [
              ItemDraft(key: 'i0', assignees: {'p1', 'p2'}),
            ],
          )
          .withoutParticipant('p1');

      expect(draft.participants.map((p) => p.key), [meKey, 'p2']);
      expect(draft.items.single.assignees, {'p2'});
    });

    test('validation names what is missing', () {
      final errors = validateSplit(
        const SplitDraft(method: SplitMethod.items, taxPercent: '40'),
      );

      expect(
        errors.keys,
        containsAll([
          SplitField.title,
          SplitField.participants,
          SplitField.items,
          SplitField.tax,
        ]),
      );
      expect(validateSplit(base.copyWith(subtotal: '100')), isEmpty);
    });

    test('the body for an equal split sends the subtotal', () {
      final body = toCreateSplitBody(
        base.copyWith(subtotal: '100', taxPercent: '14', accountId: 'acc-1'),
      );

      expect(body['method'], 'EQUAL');
      expect(body['subtotal'], 10000);
      expect(body['taxPercent'], 14);
      expect(body['accountId'], 'acc-1');
      expect(body['createPeople'], isTrue);
      expect(body.containsKey('items'), isFalse);
      expect((body['participants']! as List).first, {
        'key': 'me',
        'name': 'أنا',
        'isMe': true,
      });
    });

    test('the body for an item split sends items by participant key', () {
      final body = toCreateSplitBody(
        base.copyWith(
          method: SplitMethod.items,
          paidByMe: false,
          accountId: 'acc-1',
          items: const [
            ItemDraft(
              key: 'i0',
              name: 'بيتزا',
              price: '100',
              assignees: {'p1', meKey},
            ),
          ],
        ),
      );

      expect(body.containsKey('subtotal'), isFalse);
      expect(body.containsKey('accountId'), isFalse);
      expect((body['items']! as List).single, {
        'name': 'بيتزا',
        'price': 10000,
        'quantity': 1,
        'assignees': [meKey, 'p1'],
      });
    });
  });
}
