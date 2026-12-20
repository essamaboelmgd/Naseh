import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import 'health_card.dart';
import 'health_explainer.dart';
import 'plan_sections.dart';
import 'plan_settings_sheet.dart';
import 'plan_style.dart';
import 'strategy_panel.dart';

/// The pillars the grid shows; the explainer lists every part of the score.
const _pillarCount = 4;

/// C3: the financial plan tab, with the health score and how the month is split.
class PlanScreen extends ConsumerStatefulWidget {
  const PlanScreen({super.key});

  @override
  ConsumerState<PlanScreen> createState() => _PlanScreenState();
}

class _PlanScreenState extends ConsumerState<PlanScreen> {
  bool _switching = false;

  Future<void> _selectStrategy(
    FinancialPlan plan,
    PlanStrategy strategy,
  ) async {
    if (strategy == plan.settings.strategy) return;
    setState(() => _switching = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(financeActionsProvider).updatePlan({
        'strategy': strategy.api,
      });
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    }
    if (mounted) setState(() => _switching = false);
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
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'خطتك المالية',
                actions: [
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
    return [
      HealthCard(health: plan.health),
      const SizedBox(height: 14),
      SectionHeader(
        title: 'الأعمدة الأربعة',
        action: 'إزاي بنحسبها',
        onTap: () => showHealthExplainer(context, plan.health),
      ),
      const SizedBox(height: 14),
      _PillarGrid(pillars: pillars),
      const SizedBox(height: 14),
      const SectionHeader(title: 'استراتيجية الشهر'),
      const SizedBox(height: 14),
      StrategyPanel(
        plan: plan,
        busy: _switching,
        onSelect: (strategy) => _selectStrategy(plan, strategy),
      ),
      const SizedBox(height: 14),
      BucketsPanel(plan: plan),
      if (plan.investment case final investment?) ...[
        const SizedBox(height: 14),
        NasehCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const NasehText('الاستثمار من الادخار'),
              Text(formatMoney(investment.planned, currency: plan.currency)),
              const NasehText('المتبقي للادخار'),
              Text(
                formatMoney(
                  investment.remainingSavings,
                  currency: plan.currency,
                ),
              ),
            ],
          ),
        ),
      ],
      const SizedBox(height: 14),
      EmergencyCard(fund: plan.emergency),
      if (plan.timeline.isNotEmpty) ...[
        const SizedBox(height: 14),
        const SectionHeader(title: 'الشهر ده بالترتيب'),
        const SizedBox(height: 14),
        TimelinePanel(entries: plan.timeline),
      ],
      if (plan.insights.isNotEmpty) ...[
        const SizedBox(height: 14),
        InsightsPanel(insights: plan.insights),
      ],
      const SizedBox(height: 14),
      const PlanShortcuts(),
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
