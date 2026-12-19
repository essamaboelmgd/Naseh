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
  _DesignAssistant() : super(ApiClient(Dio()));

  @override
  Future<List<AssistantHistoryTurn>> history() async => [];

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
  testWidgets('E1 assistant empty state', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AssistantScreen(),
        overrides: [
          assistantRepositoryProvider.overrideWithValue(_DesignAssistant()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('design_e1_assistant.png'),
    );
  });
}
