import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/storage/secure_store.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/tour/tour_step.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';

const _seenKey = 'naseh.planIntroSeen';

/// Whether this device already closed the plan page's first-visit explainer.
/// Unknown (loading or unreadable storage) counts as seen, so it never flashes.
final planIntroSeenProvider = FutureProvider<bool>(
  (ref) async => await ref.read(secureStoreProvider).read(_seenKey) != null,
);

Future<void> markPlanIntroSeen(WidgetRef ref) async {
  await ref.read(secureStoreProvider).write(_seenKey, '1');
  ref.invalidate(planIntroSeenProvider);
}

/// The plan sections a coach-mark tour can point at, in reading order, each
/// with the line the tour shows. Same step type as the app tour.
abstract final class PlanTourAnchors {
  static final health = GlobalKey(debugLabel: 'plan-health');
  static final allocation = GlobalKey(debugLabel: 'plan-allocation');
  static final investment = GlobalKey(debugLabel: 'plan-investment');
  static final emergency = GlobalKey(debugLabel: 'plan-emergency');
  static final timeline = GlobalKey(debugLabel: 'plan-timeline');

  static List<TourStep> get steps => [
    for (final (index, key) in [
      health,
      allocation,
      investment,
      emergency,
      timeline,
    ].indexed)
      TourStep(
        screen: TourScreen.planning,
        anchor: key,
        title: _guide[index].$2,
        body: _guide[index].$3,
      ),
  ];
}

const _guide = [
  (
    Lucide.shieldCheck,
    'صحتك المالية',
    'درجة من 100 بتقولك وضعك إيه: بتدخر قد إيه، عندك طوارئ، والتزاماتك تقيلة ولا لأ.',
  ),
  (
    Lucide.pie,
    'توزيع دخلك',
    'دخلك متقسم أجزاء: ضروريات، رغبات، ادخار، وممكن استثمار وسداد ديون. كل جزء مكتوب قدامه مبلغه، وتقدر تغيّر التقسيمة.',
  ),
  (
    Lucide.trend,
    'فلوس الاستثمار',
    'لو بتستثمر، قسّم الفلوس دي على دهب أو صندوق أو شهادة، وناصح يقولك كل نوع ياخد كام.',
  ),
  (
    Lucide.shield,
    'صندوق الطوارئ',
    'فلوس على جنب لأي ظرف. الهدف المقترح = متوسط مصروفك الشهري × عدد الشهور اللي تختارها.',
  ),
  (
    Lucide.calendar,
    'الشهر ده بالترتيب',
    'فلوسك الشهر ده بالتاريخ: الدخل، التحويش للأهداف، الفواتير، وفي الآخر اللي يفضل لمصاريفك.',
  ),
];

/// The first-visit card at the top of the plan: what the page is and how to
/// read it, in three lines.
class PlanIntroCard extends StatelessWidget {
  const PlanIntroCard({
    super.key,
    required this.onDismiss,
    required this.onMore,
  });

  final VoidCallback onDismiss;
  final VoidCallback onMore;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: palette.brandSoft,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 8,
            children: [
              LucideIcon(Lucide.spark, size: 18, color: palette.brandInk),
              Expanded(
                child: NasehText(
                  'دي خطتك المالية',
                  style: NasehType.h3.copyWith(color: palette.ink),
                ),
              ),
            ],
          ),
          NasehText(
            'ناصح بيقسم دخلك الشهر ده ويقولك كل جزء رايح فين. ابدأ من هنا:',
            style: NasehType.caption.copyWith(color: palette.ink),
          ),
          for (final (index, line) in const [
            'شوف درجة صحتك المالية تحت.',
            'راجع توزيع دخلك، وغيّره لو مش مناسبك.',
            'تابع فلوسك الشهر ده بالترتيب لحد آخره.',
          ].indexed)
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                Container(
                  width: 20,
                  height: 20,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: NasehColors.brand500,
                    shape: BoxShape.circle,
                  ),
                  child: Text(
                    '${index + 1}',
                    textScaler: TextScaler.noScaling,
                    style: NasehType.micro.copyWith(color: Colors.white),
                  ),
                ),
                Expanded(
                  child: NasehText(
                    line,
                    style: NasehType.caption.copyWith(color: palette.ink),
                  ),
                ),
              ],
            ),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: NasehButton(
                  label: 'فهمت',
                  variant: NasehButtonVariant.brand,
                  size: NasehButtonSize.small,
                  onPressed: onDismiss,
                ),
              ),
              Expanded(
                child: NasehButton(
                  label: 'اشرحلي أكتر',
                  variant: NasehButtonVariant.secondary,
                  size: NasehButtonSize.small,
                  onPressed: onMore,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// «إزاي تستخدم الخطة»: every section of the page in one plain line each.
Future<void> showPlanGuide(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (context) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        SheetHeader(
          title: 'إزاي تستخدم خطتك',
          subtitle: 'الصفحة دي بتقولك فلوسك الشهر ده رايحة فين.',
          padding: const EdgeInsets.only(bottom: 4),
          onClose: () => Navigator.pop(context),
        ),
        for (final (icon, title, line) in _guide)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 12,
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: NasehPalette.of(context).soft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: LucideIcon(
                  icon,
                  size: 20,
                  color: NasehPalette.of(context).brandInk,
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 2,
                  children: [
                    NasehText(title, style: NasehType.bodyStrong),
                    NasehText(
                      line,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
      ],
    ),
  ),
);
