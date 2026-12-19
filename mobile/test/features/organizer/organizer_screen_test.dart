import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/organizer/data/organizer_repository.dart';
import 'package:naseh/features/organizer/presentation/organizer_screen.dart';

import '../../helpers.dart';
import 'organizer_fixture.dart';

void main() {
  late OrganizerTestApi api;

  Future<void> show(WidgetTester tester, {bool reserved = false}) async {
    usePhoneScreen(tester);
    api = OrganizerTestApi();
    api.items.first['reserved'] = reserved;
    if (reserved) {
      api.items.first['remindAt'] = DateTime(
        2026,
        12,
        17,
        10,
      ).toUtc().toIso8601String();
    }
    await tester.pumpWidget(
      testApp(
        const OrganizerScreen(clock: organizerNow),
        overrides: [
          organizerRepositoryProvider.overrideWithValue(
            OrganizerRepository(api),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets(
    'shows the next appointment and task progress, and switches tabs',
    (tester) async {
      await show(tester);
      expect(api.calls.first, ('GET', '/tasks', null));
      expect(find.text('تجديد رخصة العربية'), findsOneWidget);
      expect(find.text('2 من 4'), findsOneWidget);
      expect(find.text('مهم'), findsOneWidget);
      await tester.tap(find.text('مواعيد'));
      await tester.pumpAndSettle();
      expect(find.text('ادفع فاتورة النت'), findsNothing);
      expect(find.text('تجديد رخصة العربية'), findsOneWidget);
      await tester.tap(find.text('مهام'));
      await tester.pumpAndSettle();
      expect(find.text('ادفع فاتورة النت'), findsOneWidget);
    },
  );

  testWidgets('completion patches only the changed field and refreshes', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.byKey(const ValueKey('complete-internet')));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$2, '/tasks/internet');
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {'completed': true});
    expect(find.text('3 من 4'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('complete-internet')));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {
      'completed': false,
    });
  });

  testWidgets('creates a validated task and edits then deletes it', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.byTooltip('إضافة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(find.text('اكتب عنوان من حرفين على الأقل.'), findsOneWidget);
    await tester.enterText(find.byType(EditableText).first, 'ادفع الإيجار');
    await tester.enterText(find.byType(EditableText).last, '١٢٥٫٥٠');
    await tester.tap(find.text('مهم'));
    await tester.ensureVisible(find.text('احفظ'));
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    final create = api.calls.firstWhere((call) => call.$1 == 'POST');
    expect(create.$2, '/tasks');
    expect(create.$3, {
      'title': 'ادفع الإيجار',
      'kind': 'TASK',
      'dueAt': null,
      'priority': 'IMPORTANT',
      'amount': 12550,
      'currency': 'EGP',
    });
    await tester.ensureVisible(find.text('ادفع الإيجار'));
    await tester.tap(find.text('ادفع الإيجار'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'إيجار البيت');
    await tester.ensureVisible(find.text('احفظ'));
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('إيجار البيت'));
    await tester.tap(find.text('إيجار البيت'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('امسح'));
    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('امسح').last);
    await tester.pumpAndSettle();
    expect(api.calls, contains(('DELETE', '/tasks/new', null)));
    expect(find.text('إيجار البيت'), findsNothing);
  });

  testWidgets('appointment requires a date and failed writes stay open', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.text('مواعيد'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('إضافة'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'موعد البنك');
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(find.text('اختار ميعاد للموعد الأول.'), findsOneWidget);
    expect(api.calls.where((call) => call.$1 == 'POST'), isEmpty);
    await tester.tap(find.byTooltip('رجوع'));
    await tester.pumpAndSettle();
    api.fail = true;
    await tester.tap(find.text('احجز المبلغ'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احجز المبلغ').last);
    await tester.pumpAndSettle();
    expect(find.textContaining('مفيش اتصال'), findsOneWidget);
    expect(api.items.first['reserved'], false);
  });

  testWidgets('creates an appointment and retries a failed save', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.text('مواعيد'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('إضافة'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'موعد البنك');
    await tester.tap(find.text('اختار ميعاد'));
    await tester.pumpAndSettle();
    final dateContext = tester.element(find.byType(DatePickerDialog));
    await tester.tap(
      find.text(MaterialLocalizations.of(dateContext).okButtonLabel),
    );
    await tester.pumpAndSettle();
    final timeContext = tester.element(find.byType(TimePickerDialog));
    await tester.tap(
      find.text(MaterialLocalizations.of(timeContext).okButtonLabel),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('احفظ'));
    api.fail = true;
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(find.textContaining('مفيش اتصال'), findsOneWidget);
    api.fail = false;
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    final body =
        api.calls.lastWhere((c) => c.$1 == 'POST').$3! as Map<String, Object?>;
    expect(body['kind'], 'APPOINTMENT');
    expect(DateTime.tryParse(body['dueAt']! as String), isNotNull);
  });

  testWidgets('confirms earmarking and releases without moving money', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.text('احجز المبلغ'));
    await tester.pumpAndSettle();
    expect(find.textContaining('مفيش حركة من حساباتك'), findsOneWidget);
    expect(api.calls.where((c) => c.$1 == 'POST'), isEmpty);
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    expect(api.items.first['reserved'], false);

    await tester.tap(find.text('احجز المبلغ'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احجز المبلغ').last);
    await tester.pumpAndSettle();
    final reserve = api.calls.lastWhere((c) => c.$1 == 'POST');
    expect(reserve.$2, '/tasks/appointment/reserve');
    expect(reserve.$3, {'reserved': true});
    expect(find.text('فك الحجز'), findsOneWidget);

    await tester.tap(find.text('فك الحجز'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('فك الحجز').last);
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$3, {'reserved': false});
    expect(find.text('احجز المبلغ'), findsOneWidget);
  });

  testWidgets('shows server eligibility errors without marking reserved', (
    tester,
  ) async {
    await show(tester);
    api.reserveError = 'CONFLICT';
    await tester.tap(find.text('احجز المبلغ'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احجز المبلغ').last);
    await tester.pumpAndSettle();
    expect(find.textContaining('مش كفاية للحجز'), findsOneWidget);
    expect(api.items.first['reserved'], false);
    api.reserveError = 'VALIDATION_FAILED';
    await tester.tap(find.text('احجز المبلغ'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احجز المبلغ').last);
    await tester.pumpAndSettle();
    expect(find.textContaining('في الفترة الحالية'), findsOneWidget);
  });

  testWidgets('sets and clears an appointment reminder', (tester) async {
    await show(tester);
    await tester.tap(find.text('فكرني'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احفظ التذكير'));
    await tester.pumpAndSettle();
    final call = api.calls.lastWhere((c) => c.$1 == 'POST');
    expect(call.$2, '/tasks/appointment/reminder');
    final time = DateTime.parse(
      (call.$3! as Map<String, Object?>)['remindAt']! as String,
    );
    final due = DateTime.parse(api.items.first['dueAt']! as String);
    expect(time.isAfter(organizerNow()), true);
    expect(time.isAfter(due), false);
    expect(find.textContaining('التذكير ·'), findsOneWidget);
    await tester.tap(find.text('فكرني'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('شيل التذكير'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$3, {'remindAt': null});
    expect(find.textContaining('التذكير ·'), findsNothing);
  });

  testWidgets('rejects a reminder that is no longer in the future', (
    tester,
  ) async {
    usePhoneScreen(tester);
    var now = organizerNow();
    api = OrganizerTestApi();
    await tester.pumpWidget(
      testApp(
        OrganizerScreen(clock: () => now),
        overrides: [
          organizerRepositoryProvider.overrideWithValue(
            OrganizerRepository(api),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('فكرني'));
    await tester.pumpAndSettle();
    now = DateTime(2026, 12, 17, 10, 30);
    await tester.tap(find.text('احفظ التذكير'));
    await tester.pumpAndSettle();
    expect(find.textContaining('اختار وقت في المستقبل'), findsOneWidget);
    expect(api.calls.where((c) => c.$1 == 'POST'), isEmpty);
  });

  testWidgets('date picker rejects past times before saving a reminder', (
    tester,
  ) async {
    await show(tester);
    await tester.tap(find.text('فكرني'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('ديسمبر').last);
    await tester.pumpAndSettle();
    final dateContext = tester.element(find.byType(DatePickerDialog));
    final localizations = MaterialLocalizations.of(dateContext);
    await tester.tap(find.text(localizations.formatDecimal(16)));
    await tester.tap(find.text(localizations.okButtonLabel));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احفظ التذكير'));
    await tester.pumpAndSettle();
    expect(find.textContaining('اختار وقت في المستقبل'), findsOneWidget);
    expect(api.calls.where((c) => c.$1 == 'POST'), isEmpty);
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
  });

  testWidgets('editing only the title preserves reservation and reminder', (
    tester,
  ) async {
    await show(tester, reserved: true);
    await tester.tap(find.text('تجديد رخصة العربية'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'تجديد الرخصة');
    await tester.ensureVisible(find.text('احفظ'));
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {
      'title': 'تجديد الرخصة',
    });
    expect(api.items.first['reserved'], true);
    expect(api.items.first['remindAt'], isNotNull);
  });

  testWidgets('fits narrow and tablet widths in RTL', (tester) async {
    await show(tester);
    for (final width in [320.0, 768.0]) {
      tester.view.physicalSize = Size(width * 2, 844 * 2);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(
        Directionality.of(tester.element(find.text('مهامك ومواعيدك'))),
        TextDirection.rtl,
      );
    }
  });
}
