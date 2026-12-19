import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/token_store.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/offline/data/draft_catalog.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';
import 'package:naseh/features/offline/presentation/drafts_screen.dart';
import 'package:naseh/features/offline/presentation/draft_editor.dart';
import 'package:naseh/features/finance/data/finance_models.dart';

import '../../helpers.dart';

const _body = {
  'type': 'EXPENSE',
  'amount': 1200,
  'accountId': 'account-1',
  'categoryId': 'category-1',
  'occurredAt': '2026-12-19T10:00:00.000Z',
};

class _Api implements ApiClient {
  final calls = <Object?>[];
  @override
  Future<Json> post(String path, [Object? body]) async {
    calls.add([path, body]);
    return {};
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _OfflineApi implements ApiClient {
  @override
  Future<Json> post(String path, [Object? body]) async =>
      throw const ApiException.network();
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Sync extends TransactionDraftSync {
  _Sync() : super(_Api());
  final sent = <TransactionDraft>[];
  @override
  Future<void> send(TransactionDraft draft) async {
    sent.add(draft);
    if (sent.length == 1) throw const ApiException.network();
  }
}

class _Session extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());
}

void main() {
  test(
    'offline restoration requires a stored refresh token and cached profile',
    () async {
      final secure = MemorySecureStore();
      final tokens = TokenStore(secure);
      final auth = AuthRepository(_OfflineApi(), tokens, secure);
      secure.values['naseh.cachedMe'] = jsonEncode({
        'user': {
          'id': 'user-1',
          'phone': null,
          'email': null,
          'name': 'منى',
          'role': 'USER',
          'currency': 'EGP',
          'salaryDay': 25,
          'onboarded': true,
          'locale': 'ar',
          'theme': 'system',
        },
        'subscription': {
          'planCode': 'FREE',
          'status': 'FREE',
          'currentPeriodEnd': null,
          'cancelAtPeriodEnd': false,
          'trialAvailable': true,
          'limits': {
            'budgets': 3,
            'goals': 2,
            'bankSenders': 1,
            'aiQuestionsPerMonth': 10,
            'familyMembers': 1,
            'statementImport': false,
            'receiptScan': false,
            'exports': true,
          },
        },
      });
      expect(await auth.cachedMe(), isNull);
      await tokens.save(accessToken: 'access', refreshToken: 'refresh');
      await expectLater(auth.restore(), throwsA(isA<ApiException>()));
      expect((await auth.cachedMe())!.user.id, 'user-1');
      await tokens.clear();
      expect(await auth.cachedMe(), isNull);
    },
  );

  testWidgets('a new draft is saved locally without submitting', (
    tester,
  ) async {
    final secure = MemorySecureStore();
    final store = TransactionDraftStore(secure);
    final sync = _Sync();
    await tester.pumpWidget(
      testApp(
        const DraftEditor(
          userId: 'user-1',
          catalog: DraftCatalog(
            [DraftAccount('account-1', 'Cash', 'EGP')],
            [DraftCategory('category-1', 'Food', CategoryKind.expense)],
          ),
        ),
        overrides: [
          sessionProvider.overrideWith(_Session.new),
          transactionDraftStoreProvider.overrideWithValue(store),
          transactionDraftSyncProvider.overrideWithValue(sync),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('الحساب'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cash · EGP').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('الفئة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Food').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '12.00');
    tester.testTextInput.hide();
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('احفظ المسودة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احفظ المسودة'));
    await tester.pumpAndSettle();
    expect(
      find.text('راجع المبلغ والحساب والفئة أو حساب التحويل والرسوم.'),
      findsNothing,
    );
    expect(find.text('تعذّر حفظ المسودة على الجهاز.'), findsNothing);
    final draft = (await store.list('user-1')).single;
    expect(draft.transaction['amount'], 1200);
    expect(draft.transaction['occurredAt'], isA<String>());
    expect(sync.sent, isEmpty);
  });

  test('drafts are isolated, persisted and cleared with their catalog', () async {
    final secure = MemorySecureStore();
    final store = TransactionDraftStore(secure);
    final first = await store.add('one', _body, 'Expense');
    final second = await store.add('two', _body, 'Other');
    expect(
      first.id,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ),
      ),
    );
    expect(first.id, isNot(second.id));
    await store.saveCatalog(
      'one',
      const DraftCatalog(
        [DraftAccount('a', 'Cash', 'EGP')],
        [DraftCategory('c', 'Food', CategoryKind.expense)],
      ).toJson(),
    );
    final restored = TransactionDraftStore(secure);
    expect((await restored.list('one')).single.transaction, _body);
    expect(
      DraftCatalog.fromJson(
        (await restored.catalog('one'))!,
      ).accounts.single.name,
      'Cash',
    );
    await restored.clear('one');
    expect(await restored.list('one'), isEmpty);
    expect(await restored.catalog('one'), isNull);
    expect((await restored.list('two')).single.id, second.id);
  });

  test('sync sends the persisted mutation ID and transaction', () async {
    final api = _Api();
    final store = TransactionDraftStore(MemorySecureStore());
    final draft = await store.add('one', _body, 'Expense');
    await TransactionDraftSync(api).send(draft);
    expect(api.calls, [
      [
        '/sync/transactions',
        {'mutationId': draft.id, 'transaction': _body},
      ],
    ]);
  });

  testWidgets(
    'review is required and a network failure keeps the same draft for retry',
    (tester) async {
      final secure = MemorySecureStore();
      final store = TransactionDraftStore(secure);
      final draft = await store.add('user-1', _body, 'Expense');
      final sync = _Sync();
      await tester.pumpWidget(
        testApp(
          const DraftsScreen(),
          overrides: [
            secureStoreProvider.overrideWithValue(secure),
            transactionDraftStoreProvider.overrideWithValue(store),
            transactionDraftSyncProvider.overrideWithValue(sync),
            sessionProvider.overrideWith(_Session.new),
            meProvider.overrideWithValue(testMe()),
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(sync.sent, isEmpty);
      await tester.tap(find.text('Expense'));
      await tester.pumpAndSettle();
      expect(sync.sent, isEmpty);
      await tester.tap(find.text('أكد وأرسل'));
      await tester.pumpAndSettle();
      expect(sync.sent.single.id, draft.id);
      expect((await store.list('user-1')).single.id, draft.id);
      await tester.tap(find.text('Expense'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('أكد وأرسل'));
      await tester.pumpAndSettle();
      expect(sync.sent.map((d) => d.id), [draft.id, draft.id]);
      expect(await store.list('user-1'), isEmpty);
    },
  );
}
