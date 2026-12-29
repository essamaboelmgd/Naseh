import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';

import 'helpers.dart';

/// Stands in for the server: answers each send with the next of [answers],
/// where null means it was accepted.
class FakeDraftSync extends Fake implements TransactionDraftSync {
  FakeDraftSync([List<Json>? accepted, List<ApiException?>? answers])
    : accepted = accepted ?? [],
      answers = answers ?? [];

  final List<Json> accepted;
  final List<ApiException?> answers;
  final attempts = <TransactionDraft>[];

  @override
  Future<Json> send(TransactionDraft draft) async {
    attempts.add(draft);
    final answer = answers.isEmpty ? null : answers.removeAt(0);
    if (answer != null) throw answer;
    accepted.add(draft.transaction);
    return const {};
  }
}

class FixedSession extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());

  void signOutNow() => state = const AsyncData(SignedOut());
}

List<Override> outboxOverrides({
  required TransactionDraftSync sync,
  SecureStore? store,
}) => [
  secureStoreProvider.overrideWithValue(store ?? MemorySecureStore()),
  sessionProvider.overrideWith(FixedSession.new),
  transactionDraftSyncProvider.overrideWithValue(sync),
];

/// The app watches the session from its root; a screen pumped alone does not.
Future<void> restoreSession(WidgetTester tester) async {
  final scope = tester.element(find.byType(MaterialApp));
  await ProviderScope.containerOf(scope).read(sessionProvider.future);
}
