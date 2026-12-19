@Tags(['golden'])
library;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/telegram/presentation/telegram_screen.dart';

import '../helpers.dart';

class _TelegramFixture extends TelegramRepository {
  _TelegramFixture() : super(ApiClient(Dio()));

  @override
  Future<Json> status() async => {
    'configured': true,
    'linked': false,
    'username': 'NasehMoneyBot',
  };

  @override
  Future<Json> link() async => {
    'code': 'NSH-abcdefghijklmnop',
    'url': 'https://t.me/NasehMoneyBot?start=NSH-abcdefghijklmnop',
    'expiresAt': '2099-01-01T00:00:00Z',
  };
}

class _Pushed extends StatelessWidget {
  const _Pushed();

  @override
  Widget build(BuildContext context) => Navigator(
    onGenerateInitialRoutes: (_, _) => [
      MaterialPageRoute<void>(builder: (_) => const SizedBox()),
      MaterialPageRoute<void>(builder: (_) => const TelegramScreen()),
    ],
  );
}

void main() {
  testWidgets('E7 Telegram connection', (tester) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    await tester.pumpWidget(
      testApp(
        const _Pushed(),
        overrides: [
          telegramRepositoryProvider.overrideWithValue(_TelegramFixture()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('NSH-abcdefghijklmnop'), findsOneWidget);
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('design_e7_telegram.png'),
    );
  });
}
