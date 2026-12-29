import 'package:flutter_riverpod/flutter_riverpod.dart';

class ConnectionState {
  const ConnectionState({this.offline = false, this.shownFrom});

  final bool offline;

  /// When the saved figures on screen were loaded; null when they are live.
  final DateTime? shownFrom;
}

/// Whether the server can be reached, as the last request found it.
class ConnectionController extends Notifier<ConnectionState> {
  @override
  ConnectionState build() => const ConnectionState();

  // A provider may be building when a request ends, so changes wait a turn.
  void _set(ConnectionState Function(ConnectionState current) change) {
    Future<void>.microtask(() {
      if (!ref.mounted) return;
      final next = change(state);
      if (next.offline != state.offline || next.shownFrom != state.shownFrom) {
        state = next;
      }
    });
  }

  void offline() => _set(
    (current) => ConnectionState(offline: true, shownFrom: current.shownFrom),
  );

  void online() => _set((_) => const ConnectionState());

  /// Screens may show copies of different ages; the oldest is the honest one.
  void showCached(DateTime savedAt) => _set((current) {
    final shown = current.shownFrom;
    return ConnectionState(
      offline: true,
      shownFrom: shown == null || savedAt.isBefore(shown) ? savedAt : shown,
    );
  });
}

final connectionProvider =
    NotifierProvider<ConnectionController, ConnectionState>(
      ConnectionController.new,
    );
