import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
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

enum DraftStatus {
  /// Uploads by itself.
  waiting,

  /// The server refused it; only the user can fix it.
  rejected,

  /// Saved by an older version, which asked the user before sending.
  review,
}

/// A transaction kept on the phone until the server confirms it.
class TransactionDraft {
  const TransactionDraft({
    required this.id,
    required this.transaction,
    required this.createdAt,
    this.status = DraftStatus.waiting,
    this.attempts = 0,
    this.errorCode,
    this.errorReason,
  });

  factory TransactionDraft.fromJson(Json json) => TransactionDraft(
    id: json['id']! as String,
    transaction: Map<String, Object?>.from(json['transaction']! as Map),
    createdAt:
        DateTime.tryParse(json['createdAt'] as String? ?? '') ??
        DateTime.fromMillisecondsSinceEpoch(0),
    status:
        DraftStatus.values.asNameMap()[json['status']] ?? DraftStatus.review,
    attempts: json['attempts'] as int? ?? 0,
    errorCode: json['errorCode'] as String?,
    errorReason: json['errorReason'] as String?,
  );

  /// Also the server's key for the write: sending it twice records it once.
  final String id;
  final Json transaction;
  final DateTime createdAt;
  final DraftStatus status;
  final int attempts;
  final String? errorCode;
  final String? errorReason;

  bool get isWaiting => status == DraftStatus.waiting;

  TransactionDraft attempted() => _with(status, attempts: attempts + 1);

  TransactionDraft rejected(String code, String? reason) =>
      _with(DraftStatus.rejected, code: code, reason: reason);

  TransactionDraft queuedAgain() => _with(DraftStatus.waiting);

  TransactionDraft _with(
    DraftStatus status, {
    int? attempts,
    String? code,
    String? reason,
  }) => TransactionDraft(
    id: id,
    transaction: transaction,
    createdAt: createdAt,
    status: status,
    attempts: attempts ?? this.attempts,
    errorCode: code,
    errorReason: reason,
  );

  Json toJson() => {
    'id': id,
    'transaction': transaction,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'status': status.name,
    'attempts': attempts,
    'errorCode': errorCode,
    'errorReason': errorReason,
  };
}

class DraftUnavailable implements Exception {
  const DraftUnavailable();
}

/// Encrypted per-user list. Operations run one at a time so a sign-out cannot
/// race an earlier save.
class TransactionDraftStore {
  TransactionDraftStore(this._store);

  final SecureStore _store;
  Future<void> _tail = Future.value();

  Future<T> _queue<T>(Future<T> Function() action) {
    final result = _tail.then((_) => action());
    _tail = result.then<void>((_) {}, onError: (Object _) {});
    return result;
  }

  static String _key(String userId) => 'naseh.transactionDrafts.$userId';

  Future<List<TransactionDraft>> _read(String userId) async {
    final raw = await _store.read(_key(userId));
    if (raw == null) return [];
    try {
      return [
        for (final item in jsonDecode(raw) as List)
          TransactionDraft.fromJson(Map<String, Object?>.from(item as Map)),
      ];
    } on Object catch (error, stack) {
      FlutterError.reportError(
        FlutterErrorDetails(
          exception: error,
          stack: stack,
          library: 'offline transactions',
        ),
      );
      return _setDamagedAside(userId, raw);
    }
  }

  /// Keeps the items that can still be read and moves the unreadable text to
  /// its own key, so one damaged entry never blocks new transactions.
  Future<List<TransactionDraft>> _setDamagedAside(
    String userId,
    String raw,
  ) async {
    await _store.write('${_key(userId)}.damaged', raw);
    final readable = _readable(raw);
    await _write(userId, readable);
    return readable;
  }

  static List<TransactionDraft> _readable(String raw) {
    final Object? stored;
    try {
      stored = jsonDecode(raw);
    } on FormatException {
      return [];
    }
    if (stored is! List) return [];
    return [for (final item in stored) ?_tryItem(item)];
  }

  static TransactionDraft? _tryItem(Object? item) {
    try {
      return TransactionDraft.fromJson(Map<String, Object?>.from(item! as Map));
    } on Object {
      return null;
    }
  }

  Future<void> _write(String userId, List<TransactionDraft> drafts) =>
      drafts.isEmpty
      ? _store.delete(_key(userId))
      : _store.write(
          _key(userId),
          jsonEncode([for (final draft in drafts) draft.toJson()]),
        );

  Future<List<TransactionDraft>> list(String userId) =>
      _queue(() => _read(userId));

  /// Saves a new item and drops the one it [replaces] in the same write.
  /// Throws [DraftUnavailable] once that one was sent or is being sent, since
  /// saving its edited copy would record the transaction twice.
  Future<TransactionDraft> add(
    String userId,
    Json transaction, {
    TransactionDraft? replaces,
  }) => _queue(() async {
    final stored = await _read(userId);
    if (replaces != null &&
        !stored.any((item) => item.id == replaces.id && !item.isWaiting)) {
      throw const DraftUnavailable();
    }
    final draft = TransactionDraft(
      id: newMutationId(),
      transaction: Map.of(transaction),
      createdAt: DateTime.now(),
    );
    await _write(userId, [
      for (final item in stored)
        if (item.id != replaces?.id) item,
      draft,
    ]);
    return draft;
  });

  /// Puts [draft] in place of the item with [id], or of its own older copy.
  Future<void> replace(String userId, TransactionDraft draft, {String? id}) =>
      _queue(() async {
        final target = id ?? draft.id;
        await _write(userId, [
          for (final item in await _read(userId))
            item.id == target ? draft : item,
        ]);
      });

  Future<void> remove(String userId, String id) => _queue(() async {
    await _write(userId, [
      for (final item in await _read(userId))
        if (item.id != id) item,
    ]);
  });

  Future<void> clear(String userId) => _queue(() async {
    await _store.delete(_key(userId));
    await _store.delete('${_key(userId)}.damaged');
  });
}

class TransactionDraftSync {
  TransactionDraftSync(this._api);

  final ApiClient _api;

  Future<Json> send(TransactionDraft draft) => _api.post('/sync/transactions', {
    'mutationId': draft.id,
    'transaction': draft.transaction,
  });
}

final transactionDraftStoreProvider = Provider<TransactionDraftStore>(
  (ref) => TransactionDraftStore(ref.watch(secureStoreProvider)),
);

final transactionDraftSyncProvider = Provider<TransactionDraftSync>(
  (ref) => TransactionDraftSync(ref.watch(apiClientProvider)),
);
