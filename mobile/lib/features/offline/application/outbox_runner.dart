import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/connection_state.dart';
import '../../finance/application/finance_actions.dart';
import 'transaction_outbox.dart';

const outboxFirstDelay = Duration(seconds: 15);
const outboxLongestDelay = Duration(seconds: 60);

/// Uploads waiting transactions without being asked: when it starts, when the
/// connection returns, and on a slowing timer in between. It runs only while
/// the app is on screen with a signed-in user.
class OutboxRunner {
  OutboxRunner(this._ref);

  final Ref _ref;
  Timer? _timer;
  Duration _delay = outboxFirstDelay;
  bool _running = false;

  /// Told how many waiting transactions just arrived.
  void Function(int count)? onUploaded;

  void start() {
    _running = true;
    _delay = outboxFirstDelay;
    unawaited(_run());
  }

  void stop() {
    _running = false;
    _timer?.cancel();
    _timer = null;
  }

  void connectionChanged({required bool offline}) {
    if (!_running) return;
    _delay = outboxFirstDelay;
    if (offline) {
      _plan();
      return;
    }
    _ref.read(financeActionsProvider).refreshFinance();
    unawaited(_run());
  }

  void queued() {
    if (_running) _plan();
  }

  Future<void> _run() async {
    try {
      await _upload();
    } on PlatformException catch (error, stack) {
      // The phone's storage failed for now; the items are tried again later.
      FlutterError.reportError(
        FlutterErrorDetails(
          exception: error,
          stack: stack,
          library: 'offline transactions',
        ),
      );
      if (_running) _plan();
    }
  }

  Future<void> _upload() async {
    _timer?.cancel();
    final sent = await _ref.read(transactionOutboxProvider).flush();
    if (!_running) return;
    if (sent > 0) {
      _delay = outboxFirstDelay;
      onUploaded?.call(sent);
    }
    final waiting = await _hasWaiting();
    if (!waiting && _ref.read(connectionProvider).offline) await _ping();
    if (!_running) return;
    if (waiting || _ref.read(connectionProvider).offline) _plan();
  }

  void _plan() {
    _timer?.cancel();
    _timer = Timer(_delay, () {
      final next = _delay * 2;
      _delay = next > outboxLongestDelay ? outboxLongestDelay : next;
      unawaited(_run());
    });
  }

  Future<bool> _hasWaiting() async =>
      (await _ref.read(outboxItemsProvider.future)).any((i) => i.isWaiting);

  /// Any answer at all marks the connection as back.
  Future<void> _ping() async {
    try {
      await _ref.read(apiClientProvider).get('/me');
    } on ApiException {
      return;
    }
  }
}

final outboxRunnerProvider = Provider<OutboxRunner>((ref) {
  final runner = OutboxRunner(ref);
  ref.read(transactionOutboxProvider).onQueued = runner.queued;
  ref
    ..listen(
      connectionProvider.select((connection) => connection.offline),
      (_, offline) => runner.connectionChanged(offline: offline),
    )
    ..onDispose(runner.stop);
  return runner;
});
