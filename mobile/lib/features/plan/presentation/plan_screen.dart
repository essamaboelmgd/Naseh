import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import 'health_card.dart';
import 'allocation_panel.dart';
import 'health_explainer.dart';
import 'investment_panel.dart';
import 'investment_sheet.dart';
import 'plan_intro.dart';
import 'plan_sections.dart';
import 'plan_settings_sheet.dart';
import 'plan_style.dart';
import 'split_sheet.dart';

/// The pillars the grid shows; the explainer lists every part of the score.
const _pillarCount = 4;

/// C3: the financial plan tab, with the health score and how the month is split.
class PlanScreen extends ConsumerStatefulWidget {
  const PlanScreen({super.key});

  @override
  ConsumerState<PlanScreen> createState() => _PlanScreenState();
}

class _PlanScreenState extends ConsumerState<PlanScreen> {
  bool _savingMonths = false;

  Future<void> _setEmergencyMonths(int months) async {
    setState(() => _savingMonths = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(financeActionsProvider).updatePlan({
        'emergencyMonths': months,
      });
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    }
    if (mounted) setState(() => _savingMonths = false);
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(planProvider);
    final plan = async.value;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(planProvider);
            await ref
                .read(planProvider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            scrollCacheExtent: const ScrollCacheExtent.pixels(tourCacheExtent),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'خطتك المالية',
                actions: [
                  NasehIconButton(
                    icon: Lucide.help,
                    tooltip: 'إزاي تستخدم الخطة',
                    onPressed: () => showPlanGuide(context),
                  ),
                  NasehIconButton(
                    icon: Lucide.settings,
                    tooltip: 'إعدادات الخطة',
                    onPressed: plan == null
                        ? null
                        : () => showPlanSettingsSheet(context, plan.settings),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (plan == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(planProvider),
                )
              else
                ..._content(plan),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _content(FinancialPlan plan) {
    final pillars = [
      for (final key in healthOrder.take(_pillarCount))
        ...plan.health.components.where((component) => component.key == key),
    ];
    final introSeen = ref.watch(planIntroSeenProvider).value ?? true;
    final investment = plan.investment;
    return [
      if (!introSeen && ref.watch(appTourProvider) == null) ...[
        PlanIntroCard(
          onDismiss: () => markPlanIntroSeen(ref),
          onMore: () => showPlanGuide(context),
        ),
        const SizedBox(height: 14),
      ],
      HealthCard(key: PlanTourAnchors.health, health: plan.health),
      const SizedBox(height: 14),
      SectionHeader(
        title: 'الأعمدة الأربعة',
        action: 'إزاي بنحسبها',
        onTap: () => showHealthExplainer(context, plan.health),
      ),
      const SizedBox(height: 14),
      _PillarGrid(pillars: pillars),
      const SizedBox(height: 14),
      const SectionHeader(title: 'توزيع دخلك'),
      const SizedBox(height: 14),
      AllocationPanel(
        key: PlanTourAnchors.allocation,
        plan: plan,
        onChange: () => showSplitSheet(context, plan),
      ),
      if (investment != null) ...[
        const SizedBox(height: 14),
        InvestmentPanel(
          key: PlanTourAnchors.investment,
          plan: plan,
          investment: investment,
          onEdit: () => showInvestmentSheet(context, plan),
        ),
      ],
      const SizedBox(height: 14),
      EmergencyCard(
        key: PlanTourAnchors.emergency,
        fund: plan.emergency,
        busy: _savingMonths,
        onMonthsChanged: _setEmergencyMonths,
      ),
      if (plan.timeline.isNotEmpty) ...[
        const SizedBox(height: 14),
        const SectionHeader(title: 'الشهر ده بالترتيب'),
        const SizedBox(height: 4),
        NasehText(
          'فلوسك الشهر ده بالتاريخ: اللي داخل، اللي متشال للأهداف والفواتير، واللي يفضل لك تصرف منه.',
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
        const SizedBox(height: 10),
        TimelinePanel(
          key: PlanTourAnchors.timeline,
          entries: plan.timeline,
          goalNames: [for (final goal in plan.goalLines) goal.name],
        ),
      ],
      if (plan.insights.isNotEmpty) ...[
        const SizedBox(height: 14),
        InsightsPanel(insights: plan.insights),
      ],
      const SizedBox(height: 14),
      PlanShortcuts(key: AppTourAnchors.planShortcuts),
    ];
  }
}

class _PillarGrid extends StatelessWidget {
  const _PillarGrid({required this.pillars});

  final List<HealthComponent> pillars;

  @override
  Widget build(BuildContext context) {
    return Column(
      spacing: 10,
      children: [
        for (var i = 0; i < pillars.length; i += 2)
          Row(
            spacing: 10,
            children: [
              Expanded(child: PillarCard(component: pillars[i])),
              Expanded(
                child: i + 1 < pillars.length
                    ? PillarCard(component: pillars[i + 1])
                    : const SizedBox.shrink(),
              ),
            ],
          ),
      ],
    );
  }
}
