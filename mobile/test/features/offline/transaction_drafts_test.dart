import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/token_store.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';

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
      final restored = await auth.cachedMe();
      expect(restored!.user.id, 'user-1');
      expect(restored.subscription.planName, 'مجاني');
      await tokens.clear();
      expect(await auth.cachedMe(), isNull);
    },
  );

  test('items are kept per user and cleared together', () async {
    final secure = MemorySecureStore();
    final store = TransactionDraftStore(secure);
    final first = await store.add('one', _body);
    final second = await store.add('two', _body);
    expect(
      first.id,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ),
      ),
    );
    expect(first.id, isNot(second.id));

    final restored = TransactionDraftStore(secure);
    expect((await restored.list('one')).single.transaction, _body);
    await restored.clear('one');
    expect(await restored.list('one'), isEmpty);
    expect((await restored.list('two')).single.id, second.id);
  });

  test('sync sends the saved id and transaction', () async {
    final api = _Api();
    final store = TransactionDraftStore(MemorySecureStore());
    final draft = await store.add('one', _body);
    await TransactionDraftSync(api).send(draft);
    expect(api.calls, [
      [
        '/sync/transactions',
        {'mutationId': draft.id, 'transaction': _body},
      ],
    ]);
  });
}
