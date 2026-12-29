import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/capture/native_capture_bridge.dart';
import 'package:naseh/core/network/api_client.dart' show Json;
import 'package:naseh/features/capture/data/capture_models.dart';
import 'package:naseh/features/capture/data/capture_repository.dart';
import 'package:naseh/features/capture/presentation/bank_sms_scan.dart';
import 'package:naseh/core/widgets/naseh_card.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class _CaptureApi extends Fake implements CaptureRepository {
  int previews = 0;
  final staged = <Json>[];
  int confirmations = 0;
  final date = DateTime.utc(2026, 12, 12, 10);

  @override
  Future<SmsPreview> previewSms({
    required String sender,
    required String text,
    required DateTime receivedAt,
  }) async {
    previews++;
    expect(sender, 'CIB');
    expect(text, 'Paid EGP 125.50');
    expect(receivedAt, date);
    return SmsPreview(
      candidate: SmsPreviewCandidate(
        externalId: 'sms:stable-id',
        sender: sender,
        amount: 12550,
        income: false,
        currency: 'EGP',
        occurredAt: date,
      ),
    );
  }

  @override
  Future<({List<CaptureDraft> items, int duplicates})> stage(Json item) async {
    staged.add(item);
    return (
      items: [
        CaptureDraft(
          id: 'capture-1',
          source: CaptureSource.sms,
          status: CaptureStatus.pending,
          title: '',
          amount: 12550,
          currency: 'EGP',
          income: false,
          occurredAt: date,
          sender: 'CIB',
          accountId: 'acc-1',
        ),
      ],
      duplicates: 0,
    );
  }

  @override
  Future<CaptureDraft> confirm(String id, CaptureEdit edit) async {
    confirmations++;
    throw StateError('Unexpected confirmation');
  }
}

void main() {
  testWidgets('scan, preview and staging each require explicit consent', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final api = _CaptureApi();
    int scans = 0;
    await tester.pumpWidget(
      testApp(
        BankSmsScanScreen(
          scan: (sender) async {
            scans++;
            expect(sender, 'CIB');
            return [
              BankSmsMessage(
                id: '1',
                sender: sender,
                body: 'Paid EGP 125.50',
                receivedAt: api.date,
              ),
            ];
          },
        ),
        overrides: [
          captureRepositoryProvider.overrideWithValue(api),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'CIB');
    await tester.tap(find.text('افحص رسائل المرسل'));
    await tester.pumpAndSettle();
    expect(scans, 0);
    await tester.tap(find.text('رجوع').last);
    await tester.pumpAndSettle();
    expect(scans, 0);
    await tester.tap(find.text('افحص رسائل المرسل'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('وافق وافحص'));
    await tester.pumpAndSettle();
    expect(scans, 1);
    expect(api.previews, 0);
    expect(api.staged, isEmpty);
    await tester.tap(find.byType(NasehCard).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('عاين الرسالة على السيرفر'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('رجوع').last);
    await tester.pumpAndSettle();
    expect(api.previews, 0);
    await tester.tap(find.text('عاين الرسالة على السيرفر'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('أرسل للمعاينة'));
    await tester.pumpAndSettle();
    expect(api.previews, 1);
    expect(api.staged, isEmpty);
    expect(api.confirmations, 0);
    await tester.tap(find.text('الحساب'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('حساب المرتب').last);
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView), const Offset(0, -600));
    await tester.pumpAndSettle();
    await tester.tap(find.text('أوافق على إرسال البيانات المكتوبة للمراجعة'));
    await tester.tap(find.text('أرسل للمراجعة'));
    await tester.pumpAndSettle();
    expect(api.staged.single['externalId'], 'sms:stable-id');
    expect(api.staged.single['amount'], 12550);
    expect(api.staged.single.containsKey('text'), isFalse);
    expect(api.confirmations, 0);
  });
}
