import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../auth/application/session_controller.dart';

enum AssistantActionStatus { pending, confirmed, undone }

typedef AssistantTurn = ({String message, String reply});

class AssistantTransaction {
  const AssistantTransaction({
    required this.type,
    required this.accountId,
    required this.categoryId,
    required this.amount,
    required this.currency,
    required this.title,
    required this.occurredAt,
  });

  factory AssistantTransaction.fromJson(Json json) => AssistantTransaction(
    type: json['type']! as String,
    accountId: json['accountId']! as String,
    categoryId: json['categoryId']! as String,
    amount: json['amount']! as int,
    currency: json['currency']! as String,
    title: json['title']! as String,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
  );

  final String type;
  final String accountId;
  final String categoryId;
  final int amount;
  final String currency;
  final String title;
  final DateTime occurredAt;
}

class AssistantAction {
  const AssistantAction({
    required this.id,
    required this.status,
    required this.transaction,
    required this.expiresAt,
  });

  factory AssistantAction.fromJson(Json json) => AssistantAction(
    id: json['id']! as String,
    status: AssistantActionStatus.values.byName(
      (json['status']! as String).toLowerCase(),
    ),
    transaction: AssistantTransaction.fromJson(json['transaction']! as Json),
    expiresAt: DateTime.parse(json['expiresAt']! as String),
  );

  final String id;
  final AssistantActionStatus status;
  final AssistantTransaction transaction;
  final DateTime expiresAt;
}

class AssistantAnswer {
  const AssistantAnswer({required this.reply, required this.action});

  factory AssistantAnswer.fromJson(Json json) => AssistantAnswer(
    reply: json['reply']! as String,
    action: json['action'] == null
        ? null
        : AssistantAction.fromJson(json['action']! as Json),
  );

  final String reply;
  final AssistantAction? action;
}

class AssistantContext {
  const AssistantContext({
    this.enabled = true,
    required this.currency,
    required this.start,
    required this.end,
    required this.income,
    required this.spending,
    required this.availableToday,
    required this.dailyAllowance,
    required this.status,
  });

  factory AssistantContext.fromJson(Json json) {
    final period = json['period']! as Json;
    final safe = json['safeToSpend']! as Json;
    return AssistantContext(
      enabled: json['enabled']! as bool,
      currency: json['currency']! as String,
      start: DateTime.parse(period['start']! as String),
      end: DateTime.parse(period['end']! as String),
      income: json['income']! as int,
      spending: json['spending']! as int,
      availableToday: safe['availableToday']! as int,
      dailyAllowance: safe['dailyAllowance']! as int,
      status: safe['status']! as String,
    );
  }

  final bool enabled;
  final String currency;
  final DateTime start;
  final DateTime end;
  final int income;
  final int spending;
  final int availableToday;
  final int dailyAllowance;
  final String status;
}

class AssistantHistoryTurn {
  const AssistantHistoryTurn({
    required this.message,
    required this.reply,
    required this.action,
  });

  factory AssistantHistoryTurn.fromJson(Json json) => AssistantHistoryTurn(
    message: json['message']! as String,
    reply: json['reply']! as String,
    action: json['action'] == null
        ? null
        : AssistantAction.fromJson(json['action']! as Json),
  );

  final String message;
  final String reply;
  final AssistantAction? action;
}

class AssistantRepository {
  AssistantRepository(this._api);

  final ApiClient _api;

  Future<AssistantContext> context() async =>
      AssistantContext.fromJson(await _api.get('/assistant/context'));

  Future<List<AssistantHistoryTurn>> history() async {
    final json = await _api.get('/assistant/history');
    return (json['items']! as List<Object?>)
        .map((item) => AssistantHistoryTurn.fromJson(item! as Json))
        .toList();
  }

  Future<void> clearHistory() => _api.delete('/assistant/history');

  /// [history] is the open chat, oldest first, so follow-up questions make sense.
  Future<AssistantAnswer> ask(
    String message, {
    bool remember = false,
    List<AssistantTurn> history = const [],
  }) async => AssistantAnswer.fromJson(
    await _api.post('/assistant/ask', {
      'message': message,
      'consent': true,
      'remember': remember,
      'history': [
        for (final turn in history)
          {'message': turn.message, 'reply': turn.reply},
      ],
    }),
  );

  Future<AssistantAction> confirm(String id) async =>
      AssistantAction.fromJson(await _api.post('/assistant/$id/confirm'));

  Future<AssistantAction> undo(String id) async =>
      AssistantAction.fromJson(await _api.post('/assistant/$id/undo'));
}

final assistantRepositoryProvider = Provider<AssistantRepository>(
  (ref) => AssistantRepository(ref.watch(apiClientProvider)),
);

/// True when the signed-in plan includes no Ask Naseh questions, so the
/// screen can offer Premium before asking to share any data.
final assistantNeedsPremiumProvider = Provider<bool>((ref) {
  final session = ref.watch(sessionProvider).value;
  return session is SignedIn &&
      session.me.subscription.limits.aiQuestionsPerMonth == 0;
});
