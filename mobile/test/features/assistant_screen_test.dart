import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/assistant/data/assistant_repository.dart';
import 'package:naseh/features/assistant/presentation/assistant_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

class _Assistant extends AssistantRepository {
  _Assistant() : super(ApiClient(Dio()));

  final questions = <String>[];
  final confirmations = <String>[];
  final undos = <String>[];
  bool disabled = false;
  bool planLimited = false;
  Completer<AssistantAnswer>? pending;
  final remembered = <bool>[];
  final histories = <List<AssistantTurn>>[];
  List<AssistantHistoryTurn> saved = [];
  int clears = 0;

  @override
  Future<AssistantContext> context() async => AssistantContext(
    currency: 'EGP',
    start: DateTime(2026, 12, 1),
    end: DateTime(2026, 12, 31),
    income: 100000,
    spending: 35000,
    availableToday: 10000,
    dailyAllowance: 12000,
    status: 'OK',
  );

  @override
  Future<List<AssistantHistoryTurn>> history() async => saved;

  @override
  Future<void> clearHistory() async {
    clears++;
    saved = [];
  }

  AssistantAction action(AssistantActionStatus status) => AssistantAction(
    id: 'action-1',
    status: status,
    expiresAt: DateTime.now().add(const Duration(minutes: 15)),
    transaction: AssistantTransaction(
      type: 'EXPENSE',
      accountId: 'acc-1',
      categoryId: 'cat-food',
      amount: 35000,
      currency: 'EGP',
      title: 'غدا',
      occurredAt: DateTime.now(),
    ),
  );

  @override
  Future<AssistantAnswer> ask(
    String message, {
    bool remember = false,
    List<AssistantTurn> history = const [],
  }) async {
    questions.add(message);
    histories.add(history);
    remembered.add(remember);
    if (planLimited) throw const ApiException(402, 'PLAN_LIMIT_REACHED');
    if (disabled) throw const ApiException(503, 'PROVIDER_DISABLED');
    if (pending != null) return pending!.future;
    return AssistantAnswer(
      reply: 'راجع المقترح',
      action: action(AssistantActionStatus.pending),
    );
  }

  @override
  Future<AssistantAction> confirm(String id) async {
    confirmations.add(id);
    return action(AssistantActionStatus.confirmed);
  }

  @override
  Future<AssistantAction> undo(String id) async {
    undos.add(id);
    return action(AssistantActionStatus.undone);
  }
}

void main() {
  late _Assistant assistant;
  setUp(() => assistant = _Assistant());

  Future<void> openScreen(WidgetTester tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AssistantScreen(),
        overrides: [
          assistantRepositoryProvider.overrideWithValue(assistant),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> typeQuestion(WidgetTester tester) async {
    await tester.enterText(find.byType(TextField), 'سجل غدا');
    await tester.tap(find.byTooltip('ابعت السؤال'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
  }

  testWidgets('requires consent and does not send on cancellation', (
    tester,
  ) async {
    await openScreen(tester);
    await typeQuestion(tester);
    expect(find.text('خصوصيتك مع ناصح'), findsOneWidget);
    expect(assistant.questions, isEmpty);
    await tester.tap(find.text('مش دلوقتي'));
    await tester.pumpAndSettle();
    expect(assistant.questions, isEmpty);
    expect(find.text('سجل غدا'), findsOneWidget);
  });

  testWidgets('only confirms and undoes after explicit taps', (tester) async {
    await openScreen(tester);
    await typeQuestion(tester);
    await tester.tap(find.text('وافق وابعت'));
    await tester.pumpAndSettle();
    expect(assistant.questions, ['سجل غدا']);
    expect(assistant.confirmations, isEmpty);
    expect(find.text('غدا'), findsOneWidget);
    await tester.ensureVisible(find.text('سجّل'));
    await tester.tap(find.text('سجّل'));
    await tester.pumpAndSettle();
    expect(assistant.confirmations, ['action-1']);
    expect(assistant.undos, isEmpty);
    await tester.ensureVisible(find.text('تراجع'));
    await tester.tap(find.text('تراجع'));
    await tester.pumpAndSettle();
    expect(assistant.undos, ['action-1']);
    expect(find.text('اتلغى تسجيل العملية'), findsOneWidget);
  });

  testWidgets('sends the earlier turns of the open chat with a follow-up', (
    tester,
  ) async {
    await openScreen(tester);
    await typeQuestion(tester);
    await tester.tap(find.text('وافق وابعت'));
    await tester.pumpAndSettle();
    expect(assistant.histories.single, isEmpty);
    await tester.enterText(find.byType(TextField), 'وبعدين؟');
    await tester.tap(find.byTooltip('ابعت السؤال'));
    await tester.pumpAndSettle();
    expect(assistant.questions, ['سجل غدا', 'وبعدين؟']);
    expect(assistant.histories.last, [
      (message: 'سجل غدا', reply: 'راجع المقترح'),
    ]);
  });

  testWidgets('keeps the sent bubble when the provider is disabled', (
    tester,
  ) async {
    assistant.disabled = true;
    await openScreen(tester);
    await typeQuestion(tester);
    await tester.tap(find.text('وافق وابعت'));
    await tester.pumpAndSettle();
    expect(find.text('ناصح مش متاح دلوقتي. جرّب تاني بعدين.'), findsOneWidget);
    expect(find.text('سجل غدا'), findsOneWidget);
    expect(assistant.confirmations, isEmpty);
  });

  testWidgets('shows the sent bubble while waiting for the reply', (
    tester,
  ) async {
    assistant.pending = Completer<AssistantAnswer>();
    await openScreen(tester);
    await typeQuestion(tester);
    await tester.tap(find.text('وافق وابعت'));
    await tester.pump();
    expect(find.text('سجل غدا'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
    assistant.pending!.complete(
      const AssistantAnswer(reply: 'تمام', action: null),
    );
    await tester.pumpAndSettle();
    expect(find.text('تمام'), findsOneWidget);
  });

  testWidgets('keeps the sent bubble and offers Premium on a plan limit', (
    tester,
  ) async {
    assistant.planLimited = true;
    await openScreen(tester);
    await typeQuestion(tester);
    await tester.tap(find.text('وافق وابعت'));
    await tester.pumpAndSettle();
    expect(find.text('سجل غدا'), findsOneWidget);
    expect(find.text('اسأل ناصح متاح مع بريميوم.'), findsOneWidget);
    expect(find.text('شوف بريميوم'), findsOneWidget);
  });

  testWidgets('offers Premium to a free plan before asking for consent', (
    tester,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AssistantScreen(),
        overrides: [
          assistantRepositoryProvider.overrideWithValue(assistant),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          assistantNeedsPremiumProvider.overrideWithValue(true),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await typeQuestion(tester);
    await tester.pumpAndSettle();
    expect(find.text('وافق وابعت'), findsNothing);
    expect(find.text('اسأل ناصح متاح مع بريميوم.'), findsOneWidget);
    expect(find.text('شوف بريميوم'), findsOneWidget);
  });

  testWidgets('restores opted-in history and clears it only on confirmation', (
    tester,
  ) async {
    assistant.saved = [
      const AssistantHistoryTurn(
        message: 'سؤال قديم',
        reply: 'رد قديم',
        action: null,
      ),
    ];
    await openScreen(tester);
    expect(find.text('سؤال قديم'), findsOneWidget);
    await tester.tap(find.byTooltip('قائمة ناصح'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('مسح السجل المحفوظ'));
    await tester.pumpAndSettle();
    expect(assistant.clears, 0);
    await tester.tap(find.text('امسح السجل'));
    await tester.pumpAndSettle();
    expect(assistant.clears, 1);
    expect(find.text('سؤال قديم'), findsNothing);
  });

  testWidgets('shares history only after opting in in the preview', (
    tester,
  ) async {
    await openScreen(tester);
    await typeQuestion(tester);
    expect(find.textContaining('الدخل:'), findsOneWidget);
    await tester.tap(find.text('افتكر المحادثات'));
    await tester.tap(find.text('وافق وابعت'));
    await tester.pumpAndSettle();
    expect(assistant.remembered, [true]);
  });
}
