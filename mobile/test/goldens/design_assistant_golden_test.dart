@Tags(['golden'])
library;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/assistant/data/assistant_repository.dart';
import 'package:naseh/features/assistant/presentation/assistant_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

class _DesignAssistant extends AssistantRepository {
  _DesignAssistant.withHistory(this.turns) : super(ApiClient(Dio()));
  _DesignAssistant() : this.withHistory(const []);

  final List<AssistantHistoryTurn> turns;

  @override
  Future<List<AssistantHistoryTurn>> history() async => turns;

  @override
  Future<AssistantContext> context() async => AssistantContext(
    currency: 'EGP',
    start: DateTime(2026, 12, 1),
    end: DateTime(2026, 12, 31),
    income: 1200000,
    spending: 205000,
    availableToday: 42000,
    dailyAllowance: 60000,
    status: 'OK',
  );
}

void main() {
  Future<void> open(
    WidgetTester tester,
    _DesignAssistant assistant, {
    required bool dark,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AssistantScreen(),
        dark: dark,
        overrides: [
          assistantRepositoryProvider.overrideWithValue(assistant),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectShot(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  const turns = [
    AssistantHistoryTurn(
      message: 'صرفت كام على الأكل الشهر ده؟',
      reply: 'صرفت 2,050 ج.م على كل حاجة الشهر ده، وفاضل لك 420 ج.م النهارده.',
      action: null,
    ),
  ];

  testWidgets('E1 assistant empty state', (tester) async {
    await open(tester, _DesignAssistant(), dark: false);
    await expectShot('e1_assistant');
  });

  testWidgets('E1 assistant empty state in dark mode', (tester) async {
    await open(tester, _DesignAssistant(), dark: true);
    await expectShot('e1_assistant_dark');
  });

  testWidgets('E1 assistant chat in dark mode', (tester) async {
    await open(tester, _DesignAssistant.withHistory(turns), dark: true);
    await expectShot('e1_assistant_chat_dark');
  });

  testWidgets('E1 assistant chat', (tester) async {
    await open(tester, _DesignAssistant.withHistory(turns), dark: false);
    await expectShot('e1_assistant_chat');
  });
}
