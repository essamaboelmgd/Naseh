import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/plan/presentation/plan_intro.dart';
import '../storage/secure_store.dart';
import 'tour_step.dart';

/// Bumped whenever the tour changes enough that people should see it again.
const appTourSeenKey = 'naseh.appTourSeen.v3';

/// Lets long lists build every item so the tour can find its targets.
const tourCacheExtent = 4000.0;

/// Whether this device already finished or skipped the app tour. Unknown
/// (loading or unreadable storage) counts as seen, so the tour never flashes.
final appTourSeenProvider = FutureProvider<bool>((ref) async {
  try {
    return await ref.read(secureStoreProvider).read(appTourSeenKey) != null;
  } on Object {
    return true;
  }
});

/// The widgets the app tour points at, across the home shell and settings.
abstract final class AppTourAnchors {
  static final hero = GlobalKey(debugLabel: 'tour-hero');
  static final heroAmount = GlobalKey(debugLabel: 'tour-hero-amount');
  static final heroTabs = GlobalKey(debugLabel: 'tour-hero-tabs');
  static final accounts = GlobalKey(debugLabel: 'tour-accounts');
  static final safeToSpend = GlobalKey(debugLabel: 'tour-safe');
  static final bell = GlobalKey(debugLabel: 'tour-bell');
  static final record = GlobalKey(debugLabel: 'tour-record');
  static final netWorth = GlobalKey(debugLabel: 'tour-net-worth');
  static final txSearch = GlobalKey(debugLabel: 'tour-tx-search');
  static final txFilter = GlobalKey(debugLabel: 'tour-tx-filter');
  static final sectionsSearch = GlobalKey(debugLabel: 'tour-sections-search');
  static final sectionsMoney = GlobalKey(debugLabel: 'tour-sections-money');
  static final sections = GlobalKey(debugLabel: 'tour-sections');
  static final assistant = GlobalKey(debugLabel: 'tour-assistant');
  static final assistantInput = GlobalKey(debugLabel: 'tour-assistant-input');
  static final settingsPin = GlobalKey(debugLabel: 'tour-settings-pin');
  static final settingsSms = GlobalKey(debugLabel: 'tour-settings-sms');
  static final settingsExport = GlobalKey(debugLabel: 'tour-settings-export');
  static final settingsTheme = GlobalKey(debugLabel: 'tour-settings-theme');
  static final settingsTour = GlobalKey(debugLabel: 'tour-settings-tour');

  static List<TourStep> get steps => [
    const TourStep(
      screen: TourScreen.home,
      title: 'أهلاً بيك في ناصح',
      body:
          'ناصح بيجمع فلوسك كلها في مكان واحد ويقولك رايحة فين. جولة قصيرة نعدّي فيها على كل حاجة، تقدر تتخطاها في أي وقت.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: heroAmount,
      title: 'صافي الشهر ده',
      body:
          'الدخل ناقص الصرف من أول الشهر. الرسم تحته بيوريك كل يوم، والمس أي يوم تشوف تفاصيله.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: heroTabs,
      title: 'بدّل بين الأرقام',
      body:
          'نظرة عامة، الصرف، الدخل. اضغط على أي واحد والرقم والرسم يتغيّروا قدامك.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: accounts,
      title: 'حساباتك',
      body:
          'البنك والمحفظة والكاش في مكان واحد. اضغط على أي حساب تشوف حركته ورصيده.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: safeToSpend,
      title: 'تقدر تصرف النهارده',
      body:
          'ناصح بيحسب كام تصرف النهارده من غير ما تخرب خطة الشهر، بعد الفواتير والأهداف.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: bell,
      title: 'التنبيهات',
      body:
          'هنا بتلاقي تنبيهات الميزانية والفواتير القريبة وأي حاجة محتاجة انتباهك.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: record,
      title: 'سجّل أي عملية',
      body:
          'الزرار ده أهم زرار في التطبيق. اضغط عليه وسجّل مصروف أو دخل أو تحويل في ثواني.',
    ),
    TourStep(
      screen: TourScreen.home,
      anchor: record,
      title: 'جوه شاشة التسجيل',
      body:
          'اختار النوع (مصروف، دخل، تحويل بين حساباتك)، اكتب المبلغ، اختار التصنيف والحساب. وبدل الكتابة تقدر تسجّل بصوتك أو بصورة الفاتورة، وناصح بيقرا رسايل البنك ويجهّز لك العملية كمسودة تراجعها.',
    ),
    TourStep(
      screen: TourScreen.transactions,
      anchor: txSearch,
      title: 'دوّر في عملياتك',
      body:
          'اكتب اسم المحل أو الملاحظة أو التصنيف وهتلاقي العملية فورًا. اضغط على أي عملية تشوف تفاصيلها وتعدّلها.',
    ),
    TourStep(
      screen: TourScreen.transactions,
      anchor: txFilter,
      title: 'فلترة وتاريخ',
      body:
          'اعرض المصروف بس أو الدخل بس، أو اختار فترة معينة عشان تعرف صرفت كام في أي وقت.',
    ),
    TourStep(
      screen: TourScreen.sections,
      anchor: sectionsSearch,
      title: 'كل حاجة في «الأقسام»',
      body:
          'كل صفحات ناصح هنا: خطتك وميزانياتك وديونك ودهبك والعيلة والعادات والمهام. اكتب اسم أي حاجة وهتظهر.',
    ),
    TourStep(
      screen: TourScreen.planning,
      anchor: PlanTourAnchors.health,
      title: 'صحتك المالية',
      body:
          'درجة من 100 بتقولك وضعك إيه: بتدخر قد إيه، عندك طوارئ، والتزاماتك تقيلة ولا لأ.',
    ),
    TourStep(
      screen: TourScreen.planning,
      anchor: PlanTourAnchors.allocation,
      title: 'توزيع دخلك',
      body:
          'دخلك متقسم ضروريات ورغبات وادخار، وتقدر تغيّر التقسيمة. كل جزء قدامه مبلغه وإنت ماشي قد إيه.',
    ),
    TourStep(
      screen: TourScreen.sections,
      anchor: sectionsMoney,
      title: 'أهدافك وميزانياتك والتزاماتك',
      body:
          'حط هدف وادخر له، اعمل ميزانية لكل تصنيف، وسجّل الإيجار والاشتراكات اللي بتتكرر عشان تتحسب لك قبل ما تيجي.',
    ),
    TourStep(
      screen: TourScreen.sections,
      anchor: netWorth,
      title: 'ديونك واستثماراتك وثروتك',
      body:
          'سجّل اللي ليك واللي عليك وسدّد على دفعات. وضيف دهبك وشهاداتك وصناديقك، و«صافي الثروة» في الأقسام يجمعلك كل ده في رقم واحد.',
    ),
    TourStep(
      screen: TourScreen.assistant,
      anchor: assistantInput,
      title: 'اسأل ناصح',
      body:
          'اكتب سؤالك بالمصري، زي «صرفت كام على الأكل؟»، وناصح يرد عليك من بياناتك ويقدر يسجّل لك عمليات كمان.',
    ),
    TourStep(
      screen: TourScreen.settings,
      anchor: settingsPin,
      title: 'أمانك',
      body:
          'اقفل التطبيق برمز سري أو بصمة، وتقدر تخفي الأرصدة لما حد يبص على موبايلك.',
    ),
    TourStep(
      screen: TourScreen.settings,
      anchor: settingsSms,
      title: 'تسجيل تلقائي من رسايل البنك',
      body:
          'ناصح يقرا رسايل البنك على موبايلك ويجهّز العمليات لوحده، وإنت بس تراجعها. الرسايل بتتقرا على جهازك.',
    ),
    TourStep(
      screen: TourScreen.settings,
      anchor: settingsExport,
      title: 'بياناتك ليك',
      body: 'صدّر كل عملياتك في ملف Excel في أي وقت.',
    ),
    TourStep(
      screen: TourScreen.settings,
      anchor: settingsTheme,
      title: 'شكل التطبيق',
      body: 'فاتح أو داكن أو على حسب موبايلك، واللغة عربي أو إنجليزي.',
    ),
    TourStep(
      screen: TourScreen.settings,
      anchor: settingsTour,
      title: 'عايز تعيد الجولة؟',
      body: 'الزرار ده هنا في أي وقت يرجّعك لأول الجولة.',
    ),
    const TourStep(
      screen: TourScreen.home,
      title: 'جاهز تبدأ',
      body:
          'سجّل أول عملية دلوقتي وناصح هيتولى الباقي. لو نسيت حاجة، الجولة موجودة في الإعدادات.',
    ),
  ];
}

/// Where the tour stands: its steps and the one being shown.
@immutable
class AppTourState {
  const AppTourState({required this.steps, this.index = 0});

  final List<TourStep> steps;
  final int index;

  TourStep get current => steps[index];
  bool get isFirst => index == 0;
  bool get isLast => index == steps.length - 1;
}

/// Drives the tour. State is null while no tour is showing.
class AppTourController extends Notifier<AppTourState?> {
  @override
  AppTourState? build() => null;

  void start() => state = AppTourState(steps: AppTourAnchors.steps);

  Future<void> next() async {
    final current = state;
    if (current == null) return;
    if (current.isLast) return finish();
    state = AppTourState(steps: current.steps, index: current.index + 1);
  }

  /// Goes to the previous step; on the first step it leaves the tour.
  Future<void> back() async {
    final current = state;
    if (current == null) return;
    if (current.isFirst) return finish();
    state = AppTourState(steps: current.steps, index: current.index - 1);
  }

  /// Ends the tour, whether finished or skipped, and remembers it.
  Future<void> finish() async {
    state = null;
    try {
      await ref.read(secureStoreProvider).write(appTourSeenKey, '1');
    } on Object {
      return;
    } finally {
      ref.invalidate(appTourSeenProvider);
    }
  }
}

final appTourProvider = NotifierProvider<AppTourController, AppTourState?>(
  AppTourController.new,
);
