import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/capture/bank_sms_channel.dart';
import 'package:naseh/core/widgets/naseh_toggle.dart';
import 'package:naseh/features/capture/data/sms_sync_repository.dart';
import 'package:naseh/features/capture/presentation/sms_auto_record_panel.dart';
import 'package:naseh/features/capture/presentation/sms_permission_help.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import 'sms_auto_sync_test.dart' show FakeBankSms, FakeSmsRepository;

void main() {
  Future<void> show(
    WidgetTester tester,
    FakeSmsRepository repository,
    FakeBankSms channel,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const SmsAutoRecordScreen(),
        overrides: [
          smsSyncRepositoryProvider.overrideWithValue(repository),
          bankSmsChannelProvider.overrideWithValue(channel),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('turning on asks consent, explains what is sent and records it', (
    tester,
  ) async {
    final repository = FakeSmsRepository(autoRecord: false);
    final channel = FakeBankSms(granted: false);
    await show(tester, repository, channel);

    expect(find.text(smsAutoRecordLabel), findsOneWidget);
    expect(find.text(smsAutoRecordStorage), findsOneWidget);
    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsOneWidget);
    await tester.tap(find.text('رجوع'));
    await tester.pumpAndSettle();
    expect(repository.autoRecordCalls, isEmpty);

    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    await tester.tap(find.text('وافق وشغّل'));
    await tester.pumpAndSettle();

    expect(repository.autoRecordCalls, [true]);
    expect(channel.configured.last.enabled, isTrue);
    expect(find.text('اقرا رسايل البنك دلوقتي'), findsOneWidget);
  });

  testWidgets(
    'denied permission keeps it off and shows the restricted-settings help',
    (tester) async {
      final repository = FakeSmsRepository(autoRecord: false);
      final channel = FakeBankSms(granted: false, grantOnRequest: false);
      await show(tester, repository, channel);

      await tester.tap(find.byType(NasehToggle));
      await tester.pumpAndSettle();
      await tester.tap(find.text('وافق وشغّل'));
      await tester.pumpAndSettle();

      expect(repository.autoRecordCalls, isEmpty);
      expect(find.byType(SmsPermissionHelp), findsOneWidget);
      expect(find.text(smsPermissionSteps[2]), findsOneWidget);
    },
  );

  testWidgets('turning off clears consent and stops the receiver', (
    tester,
  ) async {
    final repository = FakeSmsRepository();
    final channel = FakeBankSms();
    await show(tester, repository, channel);

    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();

    expect(repository.autoRecordCalls, [false]);
    expect(channel.configured.last.enabled, isFalse);
    expect(find.byType(AlertDialog), findsNothing);
  });

  testWidgets('adds a bank sender by its exact name', (tester) async {
    final repository = FakeSmsRepository(senders: const []);
    final channel = FakeBankSms();
    await show(tester, repository, channel);

    await tester.enterText(find.byType(TextField), 'CIB');
    await tester.ensureVisible(find.text('ضيف البنك'));
    await tester.tap(find.text('ضيف البنك'));
    await tester.pumpAndSettle();

    expect(repository.added, ['CIB']);
    expect(find.text('CIB'), findsOneWidget);
    expect(channel.configured.last.senders, ['CIB']);
    await tester.tap(find.byTooltip('شيل البنك'));
    await tester.pumpAndSettle();
    expect(channel.configured.last.senders, isEmpty);
  });
}
