import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart' show WidgetTester, addTearDown;
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/daily_review/data/daily_review_provider.dart';
import 'package:naseh/features/daily_review/data/daily_review_repository.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/subscription/data/subscription_models.dart';
import 'package:naseh/features/waitlist/application/launch_provider.dart';

class MemorySecureStore implements SecureStore {
  final values = <String, String>{};

  @override
  Future<String?> read(String key) async => values[key];

  @override
  Future<void> write(String key, String value) async => values[key] = value;

  @override
  Future<void> delete(String key) async => values.remove(key);
}

class FakeBiometrics implements Biometrics {
  FakeBiometrics({this.available = false, this.succeeds = true});

  final bool available;
  final bool succeeds;

  @override
  Future<bool> isAvailable() async => available;

  @override
  Future<bool> authenticate() async => succeeds;
}

const freeLimits = PlanLimits(
  budgets: null,
  goals: null,
  bankSenders: null,
  aiQuestionsPerMonth: 0,
  familyMembers: null,
  statementImport: true,
  receiptScan: false,
  exports: true,
);

const freeSubscription = Subscription(
  planCode: PlanCode.free,
  planName: 'مجاني',
  planNameEn: 'Free',
  status: SubscriptionStatus.free,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  trialAvailable: true,
  limits: freeLimits,
);

Me testMe({
  bool onboarded = true,
  String? name = 'منى',
  Subscription subscription = freeSubscription,
}) => Me(
  user: User(
    id: 'user-1',
    phone: '+201012345678',
    email: null,
    name: name,
    isAdmin: false,
    currency: 'EGP',
    salaryDay: 25,
    onboarded: onboarded,
  ),
  subscription: subscription,
);

/// Wraps [child] the way the real app does: Arabic, RTL, Naseh theme.
Widget testApp(
  Widget child, {
  List<Override> overrides = const [],
  bool dark = false,
  bool stocksOpen = true,
}) => ProviderScope(
  overrides: [
    stocksOpenProvider.overrideWith((_) async => stocksOpen),
    dailyReviewProvider.overrideWith(
      (ref) async => DailyReview(
        date: DateTime(2026, 12, 19),
        streak: 3,
        days: const [],
        transactions: const [],
        reviewed: false,
      ),
    ),
    ...overrides,
  ],
  child: MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: dark ? AppTheme.dark() : AppTheme.light(),
    locale: const Locale('ar', 'EG'),
    supportedLocales: const [Locale('ar', 'EG')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    home: child,
  ),
);

/// A phone-sized screen, the size the golden images use.
void usePhoneScreen(WidgetTester tester) {
  tester.view
    ..physicalSize = const Size(390, 844) * 2
    ..devicePixelRatio = 2;
  addTearDown(tester.view.reset);
}
