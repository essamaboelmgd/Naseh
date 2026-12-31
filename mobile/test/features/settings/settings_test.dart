import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/token_store.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/settings/application/balance_visibility.dart';
import 'package:naseh/features/settings/data/settings_export.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';
import 'package:naseh/features/settings/presentation/settings_widgets.dart';
import 'package:naseh/features/subscription/data/subscription_models.dart';

import '../../helpers.dart';

class _Api implements ApiClient {
  final calls = <Object?>[];
  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    calls.add([path, query]);
    return {
      'fileName': 'transactions.csv',
      'mimeType': 'text/csv',
      'contentBase64': base64Encode(utf8.encode('date,amount')),
    };
  }

  @override
  Future<Json> patch(String path, Object body) async {
    calls.add([path, body]);
    return {};
  }

  @override
  Future<void> delete(String path, {Object? body}) async =>
      calls.add([path, body]);

  @override
  Future<Json> post(String path, [Object? body]) => throw UnimplementedError();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Session extends SessionController {
  _Session(this.me, this.actions);
  final Me me;
  final List<Object?> actions;

  @override
  Future<Session> build() async => SignedIn(me);

  @override
  Future<void> updatePreferences(Map<String, Object?> changes) async =>
      actions.add(changes);

  @override
  Future<void> deleteAccount() async {
    actions.add('delete');
    throw const ApiException(403, 'FORBIDDEN', {
      'reason': 'RECENT_SIGN_IN_REQUIRED',
    });
  }

  @override
  Future<void> signOut({bool everywhere = false}) async =>
      actions.add('signOut');
}

Me _exportMe() => testMe(
  subscription: const Subscription(
    planCode: PlanCode.free,
    status: SubscriptionStatus.free,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    trialAvailable: true,
    limits: PlanLimits(
      budgets: 3,
      goals: 2,
      bankSenders: 1,
      aiQuestionsPerMonth: 10,
      familyMembers: 1,
      statementImport: false,
      receiptScan: false,
      exports: true,
    ),
  ),
);

void main() {
  test(
    'account deletion sends confirmation and clears local credentials',
    () async {
      final api = _Api();
      final secure = MemorySecureStore();
      final tokens = TokenStore(secure);
      await tokens.save(accessToken: 'access', refreshToken: 'refresh');
      final auth = AuthRepository(api, tokens, secure);
      await auth.deleteAccount();
      expect(api.calls, [
        [
          '/me',
          {'confirmation': 'DELETE'},
        ],
      ]);
      expect(await tokens.readRefreshToken(), isNull);
    },
  );

  test(
    'transaction export requests the selected format and decodes bytes',
    () async {
      final api = _Api();
      final file = await SettingsExportRepository(
        api,
      ).transactions(TransactionExportFormat.csv);
      expect(api.calls, [
        [
          '/exports/transactions',
          {'format': 'csv'},
        ],
      ]);
      expect(file.fileName, 'transactions.csv');
      expect(utf8.decode(file.bytes), 'date,amount');
    },
  );

  test('save uses the platform dialog with file bytes', () async {
    const channel = MethodChannel('app.naseh/settings');
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    MethodCall? received;
    messenger.setMockMethodCallHandler(channel, (call) async {
      received = call;
      return true;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    final saved = await const ExportFileSaver().save(
      TransactionExport(
        fileName: 'a.csv',
        mimeType: 'text/csv',
        bytes: Uint8List.fromList([1, 2]),
      ),
    );
    expect(saved, isTrue);
    expect(received!.method, 'saveExport');
    expect(received!.arguments['fileName'], 'a.csv');
  });

  testWidgets('settings saves theme and explains recent sign-in for deletion', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final actions = <Object?>[];
    final store = MemorySecureStore();
    await tester.pumpWidget(
      testApp(
        const SettingsScreen(),
        overrides: [
          sessionProvider.overrideWith(() => _Session(_exportMe(), actions)),
          meProvider.overrideWithValue(_exportMe()),
          secureStoreProvider.overrideWithValue(store),
          biometricsProvider.overrideWithValue(FakeBiometrics()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('المظهر'), 200);
    await tester.ensureVisible(find.text('المظهر'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('المظهر'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('داكن'));
    await tester.pumpAndSettle();
    expect(actions, [
      {'theme': 'dark'},
    ]);
    await tester.scrollUntilVisible(find.text('امسح حسابي وكل بياناتي'), 300);
    await tester.ensureVisible(find.text('امسح حسابي وكل بياناتي'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('امسح حسابي وكل بياناتي'));
    await tester.pumpAndSettle();
    final deleteButton = find.widgetWithText(TextButton, 'امسح');
    expect(tester.widget<TextButton>(deleteButton).onPressed, isNull);
    await tester.enterText(find.byType(TextField), 'DELETE');
    await tester.pump();
    await tester.tap(deleteButton);
    await tester.pumpAndSettle();
    expect(find.text('محتاج تسجّل الدخول تاني'), findsOneWidget);
    await tester.tap(find.widgetWithText(TextButton, 'اخرج'));
    await tester.pumpAndSettle();
    expect(actions, [
      {'theme': 'dark'},
      'delete',
      'signOut',
    ]);
  });

  testWidgets('groups follow the agreed order and deletion is last, alone', (
    tester,
  ) async {
    tester.view
      ..physicalSize = const Size(390, 3000)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      testApp(
        const SettingsScreen(),
        overrides: [
          sessionProvider.overrideWith(() => _Session(_exportMe(), [])),
          meProvider.overrideWithValue(_exportMe()),
          secureStoreProvider.overrideWithValue(MemorySecureStore()),
          biometricsProvider.overrideWithValue(FakeBiometrics(available: true)),
        ],
      ),
    );
    await tester.pumpAndSettle();
    final tops = [
      for (final label in const [
        'منى',
        'الحساب',
        'الاشتراك',
        'يوم القبض',
        'العملة الأساسية',
        'أمان الحساب',
        'الأمان',
        'الرمز السري',
        'البصمة / Face ID',
        'اخفي الأرصدة',
        'التطبيق',
        'اللغة',
        'المظهر',
        'إشعارات الجهاز',
        'جولة في التطبيق',
        'مقدمة عن ناصح',
        'التسجيل التلقائي',
        'رسايل البنوك وكشف الحساب',
        'ناصح على تليجرام',
        'عمليات في انتظار الرفع',
        'الفئات',
        'بياناتك',
        'تصدير بياناتي (Excel)',
        'اخرج',
        'اخرج من كل الأجهزة',
        'امسح حسابي وكل بياناتي',
      ])
        tester.getTopLeft(find.text(label)).dy,
    ];
    expect(tops, [...tops]..sort());
    final alone = tester.widgetList<SettingsSection>(
      find.byType(SettingsSection),
    );
    expect(alone.last.rows, hasLength(1));
  });

  test('balance visibility persists locally', () async {
    final store = MemorySecureStore();
    final container = ProviderContainer(
      overrides: [secureStoreProvider.overrideWithValue(store)],
    );
    addTearDown(container.dispose);
    expect(await container.read(balanceVisibilityProvider.future), isFalse);
    await container.read(balanceVisibilityProvider.notifier).setHidden(true);
    expect(store.values['naseh.hideBalances'], '1');
    expect(container.read(balanceVisibilityProvider).value, isTrue);
  });
}
