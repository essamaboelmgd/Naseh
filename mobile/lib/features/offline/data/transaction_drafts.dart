import 'dart:convert';
import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/storage/secure_store.dart';

String newMutationId() {
  final random = Random.secure();
  final bytes = List<int>.generate(16, (_) => random.nextInt(256));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  final hex = bytes
      .map((byte) => byte.toRadixString(16).padLeft(2, '0'))
      .join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
}

class TransactionDraft {
  const TransactionDraft({
    required this.id,
    required this.transaction,
    required this.summary,
  });
  final String id;
  final Json transaction;
  final String summary;

  factory TransactionDraft.fromJson(Json json) => TransactionDraft(
    id: json['id']! as String,
    transaction: Map<String, Object?>.from(json['transaction']! as Map),
    summary: json['summary']! as String,
  );

  Json toJson() => {'id': id, 'transaction': transaction, 'summary': summary};
}

/// Serializes secure-store operations so logout cannot race an earlier save.
class TransactionDraftStore {
  TransactionDraftStore(this._store);
  final SecureStore _store;
  Future<void> _tail = Future.value();

  Future<T> _queue<T>(Future<T> Function() action) {
    final result = _tail.then((_) => action());
    _tail = result.then<void>((_) {}, onError: (Object _) {});
    return result;
  }

  String _key(String userId) => 'naseh.transactionDrafts.$userId';
  String _catalogKey(String userId) => 'naseh.draftCatalog.$userId';

  Future<List<TransactionDraft>> _read(String userId) async {
    final raw = await _store.read(_key(userId));
    if (raw == null) return [];
    final items = jsonDecode(raw) as List;
    return items
        .map(
          (item) =>
              TransactionDraft.fromJson(Map<String, Object?>.from(item as Map)),
        )
        .toList();
  }

  Future<void> _write(String userId, List<TransactionDraft> drafts) =>
      _store.write(
        _key(userId),
        jsonEncode(drafts.map((draft) => draft.toJson()).toList()),
      );

  Future<List<TransactionDraft>> list(String userId) =>
      _queue(() => _read(userId));

  Future<TransactionDraft> add(
    String userId,
    Json transaction,
    String summary,
  ) => _queue(() async {
    final draft = TransactionDraft(
      id: newMutationId(),
      transaction: Map.of(transaction),
      summary: summary,
    );
    final drafts = await _read(userId);
    await _write(userId, [...drafts, draft]);
    return draft;
  });

  Future<void> remove(String userId, String id) => _queue(() async {
    final drafts = await _read(userId);
    final remaining = drafts.where((draft) => draft.id != id).toList();
    if (remaining.isEmpty) {
      await _store.delete(_key(userId));
    } else {
      await _write(userId, remaining);
    }
  });

  Future<void> saveCatalog(String userId, Json catalog) =>
      _queue(() => _store.write(_catalogKey(userId), jsonEncode(catalog)));

  Future<Json?> catalog(String userId) => _queue(() async {
    final raw = await _store.read(_catalogKey(userId));
    return raw == null
        ? null
        : Map<String, Object?>.from(jsonDecode(raw) as Map);
  });

  Future<void> clear(String userId) => _queue(() async {
    try {
      await _store.delete(_key(userId));
    } finally {
      await _store.delete(_catalogKey(userId));
    }
  });
}

class TransactionDraftSync {
  TransactionDraftSync(this._api);
  final ApiClient _api;

  Future<void> send(TransactionDraft draft) async {
    await _api.post('/sync/transactions', {
      'mutationId': draft.id,
      'transaction': draft.transaction,
    });
  }
}

final transactionDraftStoreProvider = Provider<TransactionDraftStore>(
  (ref) => TransactionDraftStore(ref.watch(secureStoreProvider)),
);

final transactionDraftSyncProvider = Provider<TransactionDraftSync>(
  (ref) => TransactionDraftSync(ref.watch(apiClientProvider)),
);
