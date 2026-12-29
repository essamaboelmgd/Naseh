import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/connection_state.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_actions.dart';
import '../data/transaction_drafts.dart';

/// How long a form waits for the server before it hands over to the queue.
const _patience = Duration(seconds: 5);

/// Where a new transaction ended up: with the server, or waiting on the phone.
enum RecordResult { sent, queued }

/// Every new transaction is saved on the phone first and sent second, so
/// neither a lost answer nor a closed app can drop or repeat it.
class TransactionOutbox {
  TransactionOutbox(this._ref);

  final Ref _ref;

  /// The send in progress, shared so two never overlap.
  Future<int>? _sending;

  /// Called when something is left waiting, to plan the next try.
  void Function()? onQueued;

  TransactionDraftStore get _store => _ref.read(transactionDraftStoreProvider);

  String? get _owner {
    final session = _ref.read(sessionProvider).value;
    return session is SignedIn ? session.me.user.id : null;
  }

  /// Saves [body] and tries to send it at once. A refusal by the server is
  /// thrown for the form to show, and leaves [replaces] as it was.
  Future<RecordResult> record(Json body, {TransactionDraft? replaces}) async {
    final owner = _owner;
    if (owner == null) throw const ApiException(401, 'UNAUTHENTICATED');
    final item = await _save(owner, body, replaces);
    _changed();
    if (_ref.read(connectionProvider).offline) return _leftWaiting();

    try {
      await flush().timeout(_patience);
    } on TimeoutException {
      return _leftWaiting();
    } on PlatformException {
      // Already saved above, so the background upload finishes the job.
      return _leftWaiting();
    }
    final left = await _find(owner, item.id);
    if (left == null) return RecordResult.sent;
    if (left.isWaiting) return _leftWaiting();

    if (replaces == null) {
      await _store.remove(owner, item.id);
    } else {
      await _store.replace(owner, replaces, id: item.id);
    }
    _changed();
    throw ApiException(409, left.errorCode ?? 'CONFLICT', {
      'reason': ?left.errorReason,
    });
  }

  Future<TransactionDraft> _save(
    String owner,
    Json body,
    TransactionDraft? replaces,
  ) async {
    try {
      return await _store.add(owner, body, replaces: replaces);
    } on DraftUnavailable {
      throw const ApiException(409, 'DRAFT_UNAVAILABLE');
    } on PlatformException {
      throw const ApiException(507, 'PHONE_STORAGE');
    }
  }

  RecordResult _leftWaiting() {
    onQueued?.call();
    return RecordResult.queued;
  }

  Future<TransactionDraft?> _find(String owner, String id) async =>
      (await _store.list(owner)).where((item) => item.id == id).firstOrNull;

  /// Sends what is waiting, oldest first, and returns how many arrived.
  /// Joining a send already in progress returns 0 so nothing counts twice.
  Future<int> flush() async {
    while (_sending != null) {
      await _sending;
    }
    final run = _sendWaiting();
    _sending = run;
    try {
      return await run;
    } finally {
      _sending = null;
    }
  }

  Future<int> _sendWaiting() async {
    final owner = _owner;
    if (owner == null) return 0;
    var sent = 0;
    for (final item in await _store.list(owner)) {
      if (!item.isWaiting) continue;
      // The next user must never send what this one recorded.
      if (_owner != owner) break;
      final attempt = item.attempted();
      await _store.replace(owner, attempt);
      try {
        await _ref.read(transactionDraftSyncProvider).send(attempt);
      } on ApiException catch (error) {
        if (error.isTemporary || error.status == 401) break;
        await _store.replace(
          owner,
          attempt.rejected(error.code, error.details['reason'] as String?),
        );
        _changed();
        continue;
      }
      await _store.remove(owner, item.id);
      sent++;
      _changed();
    }
    if (sent > 0 && _owner == owner) {
      _ref.read(financeActionsProvider).refreshFinance();
    }
    return sent;
  }

  Future<void> retry(TransactionDraft item) async {
    final owner = _owner;
    if (owner == null) return;
    await _store.replace(owner, item.queuedAgain());
    _changed();
    await flush();
    onQueued?.call();
  }

  Future<void> remove(TransactionDraft item) async {
    final owner = _owner;
    if (owner == null) return;
    await _store.remove(owner, item.id);
    _changed();
  }

  void _changed() => _ref.invalidate(outboxItemsProvider);
}

final transactionOutboxProvider = Provider<TransactionOutbox>(
  TransactionOutbox.new,
);

/// What this user's phone still holds, oldest first.
final outboxItemsProvider = FutureProvider<List<TransactionDraft>>((ref) {
  final owner = ref.watch(
    sessionProvider.select(
      (session) => switch (session.value) {
        SignedIn(:final me) => me.user.id,
        _ => null,
      },
    ),
  );
  if (owner == null) return const [];
  return ref.watch(transactionDraftStoreProvider).list(owner);
});
