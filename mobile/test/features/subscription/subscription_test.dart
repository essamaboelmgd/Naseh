import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/config/app_config.dart';
import 'package:naseh/core/localization/app_language.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/widgets/naseh_button.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/subscription/data/billing_copy.dart';
import 'package:naseh/features/subscription/data/plan_copy.dart';
import 'package:naseh/features/subscription/data/subscription_models.dart';
import 'package:naseh/features/subscription/data/subscription_repository.dart';
import 'package:naseh/features/subscription/presentation/plan_card.dart';
import 'package:naseh/features/subscription/presentation/subscription_screen.dart';

import '../../helpers.dart';

const _limitsJson = <String, Object?>{
  'accounts': 5,
  'budgets': 4,
  'goals': 3,
  'holdings': 2,
  'bankSenders': 1,
  'aiQuestionsPerMonth': 20,
  'familyMembers': 1,
  'statementImport': true,
  'receiptScan': true,
  'exports': true,
  'fullHistory': true,
};

const _planJson = <String, Object?>{
  'code': 'NASEH_PLUS_42',
  'name': 'باقة مخصصة',
  'nameEn': 'Custom plan',
  'description': 'وصف الباقة',
  'descriptionEn': 'Plan description',
  'monthlyPrice': 12500,
  'yearlyPrice': 120000,
  'customDays': 45,
  'customPrice': 18000,
  'highlighted': true,
  'limits': _limitsJson,
};

Map<String, Object?> _subscriptionJson({
  String planCode = 'NASEH_PLUS_42',
  String source = 'GIFT',
}) => {
  'planCode': planCode,
  'planName': 'باقة مخصصة',
  'planNameEn': 'Custom plan',
  'status': 'ACTIVE',
  'source': source,
  'interval': null,
  'currentPeriodEnd': '2027-02-01T12:00:00.000Z',
  'cancelAtPeriodEnd': false,
  'trialAvailable': false,
  'limits': _limitsJson,
};

Subscription _subscription({
  String code = 'FREE',
  bool trialAvailable = true,
}) => Subscription(
  planCode: code,
  planName: code == PlanCode.free ? 'مجاني' : 'باقة مخصصة',
  planNameEn: code == PlanCode.free ? 'Free' : 'Custom plan',
  status: code == PlanCode.free
      ? SubscriptionStatus.free
      : SubscriptionStatus.active,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  trialAvailable: trialAvailable,
  limits: freeLimits,
);

Plan _plan({String code = 'PREMIUM'}) => Plan(
  code: code,
  name: 'بريميوم',
  nameEn: 'Premium',
  description: 'مميزات أكتر',
  descriptionEn: 'More features',
  monthlyPrice: 7900,
  yearlyPrice: 59900,
  customDays: 45,
  customPrice: 9900,
  highlighted: true,
  limits: freeLimits,
);

SubscriptionOrder _order({
  String id = 'order-1',
  SubscriptionOrderStatus status = SubscriptionOrderStatus.pending,
  String? reviewNote,
}) => SubscriptionOrder(
  id: id,
  planCode: 'PREMIUM',
  planName: 'بريميوم',
  planNameEn: 'Premium',
  term: 'MONTH',
  days: 30,
  listPrice: 7900,
  discount: 0,
  amount: 7900,
  promoCode: null,
  status: status,
  method: 'محفظة موبايل',
  reference: '01012345678',
  note: null,
  reviewNote: reviewNote,
  createdAt: DateTime.utc(2026, 12, 30),
  reviewedAt: null,
);

class _UnusedApi implements ApiClient {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _MemoryApi implements ApiClient {
  final calls = <(String, Object?)>[];
  Json getResponse = const {};
  Json postResponse = const {};

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    calls.add((path, query));
    return getResponse;
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    calls.add((path, body));
    return postResponse;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _MemoryRepository extends SubscriptionRepository {
  _MemoryRepository() : super(_UnusedApi());

  List<Plan> availablePlans = [_plan()];
  List<SubscriptionOrder> currentOrders = [];
  List<BillingMethod> paymentMethods = const [
    BillingMethod(
      id: 'method-1',
      name: 'محفظة موبايل',
      account: '01098765432',
      instructions: 'حوّل المبلغ على الرقم ده واكتب اسمك.',
    ),
  ];
  AvailableOffer? offer;
  Quote currentQuote = const Quote(
    listPrice: 7900,
    discount: 0,
    amount: 7900,
    days: 30,
    promoCode: null,
  );
  ApiException? quoteFailure;
  ApiException? orderFailure;
  bool changePriceOnOrder = false;
  final quoteCalls = <(String, String, String?)>[];
  final placedOrders = <Map<String, Object?>>[];
  String? redeemedCode;
  String? claimedOfferId;
  String? canceledOrderId;

  @override
  Future<List<Plan>> plans() async => availablePlans;

  @override
  Future<List<SubscriptionOrder>> orders() async => currentOrders;

  @override
  Future<List<BillingMethod>> methods() async => paymentMethods;

  @override
  Future<AvailableOffer?> availableOffer() async => offer;

  @override
  Future<Quote> quote({
    required String planCode,
    required String term,
    String? promoCode,
  }) async {
    quoteCalls.add((
      planCode,
      term,
      promoCode?.isEmpty == true ? null : promoCode,
    ));
    if (quoteFailure case final error?) throw error;
    return Quote(
      listPrice: currentQuote.listPrice,
      discount: currentQuote.discount,
      amount: currentQuote.amount,
      days: currentQuote.days,
      promoCode: promoCode?.isEmpty == true ? null : promoCode,
    );
  }

  @override
  Future<SubscriptionOrder> placeOrder({
    required String planCode,
    required String term,
    required int expectedAmount,
    String? promoCode,
    String? methodId,
    String? reference,
    String? note,
  }) async {
    placedOrders.add({
      'planCode': planCode,
      'term': term,
      'expectedAmount': expectedAmount,
      'promoCode': ?promoCode,
      'methodId': ?methodId,
      'reference': ?reference,
      'note': ?note,
    });
    if (changePriceOnOrder) {
      changePriceOnOrder = false;
      currentQuote = const Quote(
        listPrice: 8500,
        discount: 0,
        amount: 8500,
        days: 30,
        promoCode: null,
      );
      throw const ApiException(409, 'PRICE_CHANGED');
    }
    if (orderFailure case final error?) {
      if (error.code == 'ORDER_PENDING' && currentOrders.isEmpty) {
        currentOrders = [_order()];
      }
      throw error;
    }
    final order = _order();
    currentOrders = [order, ...currentOrders];
    return order;
  }

  @override
  Future<List<SubscriptionOrder>> cancelOrder(String id) async {
    canceledOrderId = id;
    currentOrders = [
      for (final order in currentOrders)
        if (order.id == id)
          _order(id: id, status: SubscriptionOrderStatus.canceled)
        else
          order,
    ];
    return currentOrders;
  }

  @override
  Future<Subscription> redeemGiftCode(String code) async {
    redeemedCode = code;
    return _subscription(code: 'PREMIUM', trialAvailable: false);
  }

  @override
  Future<Subscription> claimOffer(String id) async {
    claimedOfferId = id;
    return _subscription(code: 'PREMIUM', trialAvailable: false);
  }
}

class _TestSession extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());

  @override
  Future<void> reload() async {}
}

class _ApprovedSession extends _TestSession {
  int reloads = 0;

  @override
  Future<void> reload() async {
    await future;
    reloads++;
    replaceSubscription(_subscription(code: 'PREMIUM', trialAvailable: false));
  }
}

void main() {
  setUp(() => useAppLanguage('ar'));

  group('subscription models', () {
    test('keeps an admin-created plan code and both server names', () {
      final plan = Plan.fromJson(_planJson);
      expect(plan.code, 'NASEH_PLUS_42');
      expect(plan.name, 'باقة مخصصة');
      expect(plan.nameEn, 'Custom plan');
      expect(plan.customDays, 45);
      expect(plan.customPrice, 18000);
      expect(plan.limits.accounts, 5);
      expect(plan.limits.holdings, 2);
      expect(plan.limits.fullHistory, isTrue);
    });

    test('preserves GIFT and unknown subscription sources safely', () {
      expect(Subscription.fromJson(_subscriptionJson()).source, 'GIFT');
      expect(
        Subscription.fromJson(
          _subscriptionJson(source: 'FUTURE_SOURCE'),
        ).source,
        'FUTURE_SOURCE',
      );
      expect(
        Subscription.fromJson(_subscriptionJson()).planCode,
        'NASEH_PLUS_42',
      );
    });

    test('shows AI highlights before other plan features', () {
      final highlights = planHighlights(PlanLimits.fromJson(_limitsJson));
      expect(highlights.take(3), [
        '20 سؤال لناصح في الشهر',
        'قراية الإيصالات والتسجيل بالصوت',
        '5 حسابات',
      ]);
    });

    test('quote reads promoCode as a nullable string', () {
      final quote = Quote.fromJson({
        'listPrice': 10000,
        'discount': 1000,
        'amount': 9000,
        'days': 30,
        'promoCode': 'SAVE10',
      });
      expect(quote.promoCode, 'SAVE10');
      expect(
        Quote.fromJson({
          'listPrice': 10000,
          'discount': 1000,
          'amount': 9000,
          'days': 30,
          'promoCode': null,
        }).promoCode,
        isNull,
      );
    });
  });

  test('billing repository sends the quote and order contract', () async {
    final api = _MemoryApi();
    final repository = SubscriptionRepository(api);
    api.postResponse = {
      'listPrice': 7900,
      'discount': 500,
      'amount': 7400,
      'days': 30,
      'promoCode': 'SAVE10',
    };

    final quote = await repository.quote(
      planCode: 'PREMIUM',
      term: 'MONTH',
      promoCode: 'save10',
    );
    expect(quote.promoCode, 'SAVE10');
    expect(api.calls.single.$1, '/billing/quote');
    expect(api.calls.single.$2, {
      'planCode': 'PREMIUM',
      'term': 'MONTH',
      'promoCode': 'save10',
    });

    api.postResponse = {
      'id': 'order-1',
      'planCode': 'PREMIUM',
      'planName': 'بريميوم',
      'planNameEn': 'Premium',
      'term': 'MONTH',
      'days': 30,
      'listPrice': 7900,
      'discount': 500,
      'amount': 7400,
      'promoCode': 'SAVE10',
      'status': 'PENDING',
      'method': 'Wallet',
      'reference': '01012345678',
      'note': null,
      'reviewNote': null,
      'createdAt': '2026-12-30T12:00:00.000Z',
      'reviewedAt': null,
    };
    await repository.placeOrder(
      planCode: 'PREMIUM',
      term: 'MONTH',
      expectedAmount: quote.amount,
      promoCode: quote.promoCode,
      methodId: 'method-1',
      reference: '01012345678',
    );
    expect(api.calls.last.$1, '/billing/orders');
    expect(api.calls.last.$2, {
      'planCode': 'PREMIUM',
      'term': 'MONTH',
      'expectedAmount': 7400,
      'promoCode': 'SAVE10',
      'methodId': 'method-1',
      'reference': '01012345678',
    });
  });

  if (AppConfig.manualBilling) {
    testWidgets('quotes, displays payment instructions, and sends an order', (
      tester,
    ) async {
      usePhoneScreen(tester);
      final repository = _MemoryRepository();
      await tester.pumpWidget(
        testApp(
          const SubscriptionScreen(),
          overrides: [
            subscriptionRepositoryProvider.overrideWithValue(repository),
            meProvider.overrideWithValue(testMe()),
            sessionProvider.overrideWith(_TestSession.new),
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('باقات ناصح'), findsOneWidget);
      expect(repository.quoteCalls, isEmpty);
      await tester.scrollUntilVisible(find.text('اشترك'), 200);
      await tester.pumpAndSettle();
      await tester.tap(find.text('اشترك'));
      await tester.pumpAndSettle();
      expect(repository.quoteCalls, [(PlanCode.premium, 'MONTH', null)]);

      await tester.enterText(
        find.byKey(const Key('subscription.promo-code')),
        'SAVE10',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('subscription.apply-code')));
      await tester.pumpAndSettle();
      expect(repository.quoteCalls.last, (PlanCode.premium, 'MONTH', 'SAVE10'));

      await tester.tap(find.text('كمّل'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('محفظة موبايل').last);
      await tester.pumpAndSettle();
      expect(find.text('01098765432'), findsOneWidget);
      expect(find.text('حوّل المبلغ على الرقم ده واكتب اسمك.'), findsOneWidget);
      String? copied;
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            copied = (call.arguments as Map)['text'] as String;
          }
          return null;
        },
      );
      await tester.tap(find.byKey(const Key('subscription.copy-account')));
      await tester.pumpAndSettle();
      expect(copied, '01098765432');
      expect(find.text('اتنسخ'), findsOneWidget);
      await tester.tap(find.text('حوّلت الفلوس، كمّل'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('subscription.reference')),
        '01012345678',
      );
      await tester.pump();
      await tester.ensureVisible(
        find.byKey(const Key('subscription.submit-order')),
      );
      await tester.tap(find.byKey(const Key('subscription.submit-order')));
      await tester.pumpAndSettle();
      expect(find.text('طلبك وصل، بنراجعه ونفعّله'), findsOneWidget);
      expect(repository.placedOrders.single, {
        'planCode': PlanCode.premium,
        'term': 'MONTH',
        'expectedAmount': 7900,
        'promoCode': 'SAVE10',
        'methodId': 'method-1',
        'reference': '01012345678',
        'note': '',
      });
    });

    testWidgets(
      'PRICE_CHANGED refreshes and displays the new quote before retry',
      (tester) async {
        usePhoneScreen(tester);
        final repository = _MemoryRepository()..changePriceOnOrder = true;
        await tester.pumpWidget(
          testApp(
            const SubscriptionScreen(),
            overrides: [
              subscriptionRepositoryProvider.overrideWithValue(repository),
              meProvider.overrideWithValue(testMe()),
              sessionProvider.overrideWith(_TestSession.new),
            ],
          ),
        );
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(find.text('اشترك'), 200);
        await tester.pumpAndSettle();
        await tester.tap(find.text('اشترك'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('كمّل'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('محفظة موبايل').last);
        await tester.pumpAndSettle();
        await tester.tap(find.text('حوّلت الفلوس، كمّل'));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('subscription.reference')),
          '01012345678',
        );
        await tester.pump();
        await tester.ensureVisible(
          find.byKey(const Key('subscription.submit-order')),
        );
        await tester.tap(find.byKey(const Key('subscription.submit-order')));
        await tester.pumpAndSettle();

        expect(repository.placedOrders, hasLength(1));
        expect(repository.quoteCalls, hasLength(2));
        expect(find.textContaining('السعر اتغير'), findsOneWidget);
        expect(find.textContaining('85 ج.م'), findsOneWidget);
      },
    );

    testWidgets('a typed code is priced before going on', (tester) async {
      usePhoneScreen(tester);
      final repository = _MemoryRepository();
      await tester.pumpWidget(
        testApp(
          const SubscriptionScreen(),
          overrides: [
            subscriptionRepositoryProvider.overrideWithValue(repository),
            meProvider.overrideWithValue(testMe()),
            sessionProvider.overrideWith(_TestSession.new),
          ],
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('اشترك'), 200);
      await tester.pumpAndSettle();
      await tester.tap(find.text('اشترك'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('subscription.promo-code')),
        'SAVE10',
      );
      await tester.pump();
      await tester.tap(find.text('كمّل'));
      await tester.pumpAndSettle();
      expect(repository.quoteCalls.last, (PlanCode.premium, 'MONTH', 'SAVE10'));
      expect(find.text('حوّلت الفلوس، كمّل'), findsNothing);
    });

    testWidgets('PROMO_INVALID explains that gift codes use the gift field', (
      tester,
    ) async {
      usePhoneScreen(tester);
      final repository = _MemoryRepository()
        ..quoteFailure = const ApiException(400, 'PROMO_INVALID', {
          'reason': 'WRONG_KIND',
        });
      await tester.pumpWidget(
        testApp(
          const SubscriptionScreen(),
          overrides: [
            subscriptionRepositoryProvider.overrideWithValue(repository),
            meProvider.overrideWithValue(testMe()),
            sessionProvider.overrideWith(_TestSession.new),
          ],
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('اشترك'), 200);
      await tester.pumpAndSettle();
      await tester.tap(find.text('اشترك'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('subscription.promo-code')),
        'GIFT10',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('subscription.apply-code')));
      await tester.pumpAndSettle();
      expect(
        find.text('ده كوبون هدية. اكتبه في خانة كوبون الهدية.'),
        findsOneWidget,
      );
      expect(find.text('كمّل'), findsOneWidget);
      final next = tester.widget<NasehButton>(
        find.ancestor(
          of: find.text('كمّل'),
          matching: find.byType(NasehButton),
        ),
      );
      expect(next.onPressed, isNull);
    });

    testWidgets(
      'gift code calls redeem and refreshes the current subscription',
      (tester) async {
        usePhoneScreen(tester);
        final repository = _MemoryRepository();
        await tester.pumpWidget(
          testApp(
            const SubscriptionScreen(),
            overrides: [
              subscriptionRepositoryProvider.overrideWithValue(repository),
              meProvider.overrideWithValue(testMe()),
              sessionProvider.overrideWith(_TestSession.new),
            ],
          ),
        );
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(find.text('فعّل الهدية'), 200);
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(TextField).last, 'GIFT10');
        await tester.pumpAndSettle();
        await tester.tap(find.text('فعّل الهدية'));
        await tester.pumpAndSettle();
        expect(repository.redeemedCode, 'GIFT10');
        expect(find.text('الهدية اتفعّلت'), findsOneWidget);
      },
    );

    testWidgets('pending orders show status and can be canceled', (
      tester,
    ) async {
      usePhoneScreen(tester);
      final repository = _MemoryRepository()..currentOrders = [_order()];
      await tester.pumpWidget(
        testApp(
          const SubscriptionScreen(),
          overrides: [
            subscriptionRepositoryProvider.overrideWithValue(repository),
            meProvider.overrideWithValue(testMe()),
            sessionProvider.overrideWith(_TestSession.new),
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('مستني المراجعة'), findsOneWidget);
      await tester.tap(find.text('الغي الطلب'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('أكّد الإلغاء'));
      await tester.pumpAndSettle();
      expect(repository.canceledOrderId, 'order-1');
    });
  } else {
    testWidgets('store build shows the current plan and hides billing', (
      tester,
    ) async {
      usePhoneScreen(tester);
      final repository = _MemoryRepository();
      await tester.pumpWidget(
        testApp(
          const SubscriptionScreen(),
          overrides: [
            subscriptionRepositoryProvider.overrideWithValue(repository),
            meProvider.overrideWithValue(testMe()),
            sessionProvider.overrideWith(_TestSession.new),
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byType(CurrentPlanCard), findsOneWidget);
      expect(find.text('باقات ناصح'), findsNothing);
      expect(find.text('معاك كوبون هدية؟'), findsNothing);
      expect(find.text('اشترك'), findsNothing);
      expect(repository.quoteCalls, isEmpty);
    });
  }

  testWidgets('a plan approved by the admin shows without a restart', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final session = _ApprovedSession();
    await tester.pumpWidget(
      testApp(
        const SubscriptionScreen(),
        overrides: [
          subscriptionRepositoryProvider.overrideWithValue(_MemoryRepository()),
          sessionProvider.overrideWith(() => session),
          meProvider.overrideWith((ref) {
            final current = ref.watch(sessionProvider).value;
            return current is SignedIn ? current.me : testMe();
          }),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(
      find.descendant(
        of: find.byType(CurrentPlanCard),
        matching: find.text('باقة مخصصة'),
      ),
      findsOneWidget,
    );

    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(session.reloads, 2);
  }, skip: !AppConfig.manualBilling);

  testWidgets('an open page looks for the answer only while a request waits', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final session = _ApprovedSession();
    final repository = _MemoryRepository()
      ..currentOrders = [_order(status: SubscriptionOrderStatus.pending)];
    await tester.pumpWidget(
      testApp(
        const SubscriptionScreen(),
        overrides: [
          subscriptionRepositoryProvider.overrideWithValue(repository),
          meProvider.overrideWithValue(testMe()),
          sessionProvider.overrideWith(() => session),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(session.reloads, 1);

    repository.currentOrders = [
      _order(status: SubscriptionOrderStatus.approved),
    ];
    await tester.pump(const Duration(seconds: 31));
    await tester.pumpAndSettle();
    expect(session.reloads, 2);

    await tester.pump(const Duration(seconds: 31));
    await tester.pumpAndSettle();
    expect(session.reloads, 2);
  }, skip: !AppConfig.manualBilling);

  testWidgets('rejected order shows the reviewer reason', (tester) async {
    if (!AppConfig.manualBilling) return;
    usePhoneScreen(tester);
    final repository = _MemoryRepository()
      ..currentOrders = [
        _order(
          status: SubscriptionOrderStatus.rejected,
          reviewNote: 'رقم التحويل مش مطابق.',
        ),
      ];
    await tester.pumpWidget(
      testApp(
        const SubscriptionScreen(),
        overrides: [
          subscriptionRepositoryProvider.overrideWithValue(repository),
          meProvider.overrideWithValue(testMe()),
          sessionProvider.overrideWith(_TestSession.new),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('مرفوض'), findsOneWidget);
    expect(find.text('رقم التحويل مش مطابق.'), findsOneWidget);
  });

  test('billing errors have clear price and pending messages', () {
    expect(
      billingErrorMessage(const ApiException(409, 'PRICE_CHANGED')),
      'السعر اتغير. حدّثنا السعر، راجع الإجمالي قبل ما تبعت.',
    );
    expect(
      billingErrorMessage(const ApiException(409, 'ORDER_PENDING')),
      'عندك طلب مستني المراجعة. راجعه فوق.',
    );
  });
}
