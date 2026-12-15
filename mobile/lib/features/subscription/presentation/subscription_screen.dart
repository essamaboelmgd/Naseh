import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../auth/application/session_controller.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';
import 'plan_card.dart';

class SubscriptionScreen extends ConsumerStatefulWidget {
  const SubscriptionScreen({super.key});

  @override
  ConsumerState<SubscriptionScreen> createState() => _SubscriptionScreenState();
}

class _SubscriptionScreenState extends ConsumerState<SubscriptionScreen> {
  bool _yearly = true;

  @override
  Widget build(BuildContext context) {
    final plans = ref.watch(plansProvider);
    final current = ref.watch(meProvider).subscription.planCode;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(plansProvider);
          await ref.read(sessionProvider.notifier).reload();
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            const PageHeader(
              title: 'الاشتراك',
              subtitle: 'ادفع بس لما ناصح يوفرلك أكتر من تمنه.',
            ),
            const CurrentPlanCard(),
            const SizedBox(height: 28),
            Row(
              children: [
                const Expanded(child: Text('الخطط', style: NasehTextStyles.h2)),
                SegmentedButton<bool>(
                  showSelectedIcon: false,
                  segments: const [
                    ButtonSegment(value: false, label: Text('شهري')),
                    ButtonSegment(value: true, label: Text('سنوي')),
                  ],
                  selected: {_yearly},
                  onSelectionChanged: (value) =>
                      setState(() => _yearly = value.first),
                ),
              ],
            ),
            const SizedBox(height: 16),
            ...plans.when(
              data: (items) => [
                for (final plan in items) ...[
                  _PlanTile(
                    plan: plan,
                    yearly: _yearly,
                    current: plan.code == current,
                  ),
                  const SizedBox(height: 12),
                ],
              ],
              loading: () => const [
                Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(child: CircularProgressIndicator()),
                ),
              ],
              error: (error, _) => [
                Text(errorMessage(error), style: NasehTextStyles.body),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'الدفع أونلاين جاي قريب. لحد ما يشتغل، الترقية بتتم من خلال فريق ناصح.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PlanTile extends StatelessWidget {
  const _PlanTile({
    required this.plan,
    required this.yearly,
    required this.current,
  });

  final Plan plan;
  final bool yearly;
  final bool current;

  @override
  Widget build(BuildContext context) {
    final highlight = plan.code == PlanCode.premium;
    final foreground = highlight ? Colors.white : NasehColors.ink900;
    final muted = highlight ? Colors.white70 : NasehColors.ink600;
    final price = yearly ? plan.yearlyPrice : plan.monthlyPrice;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: highlight ? NasehColors.ink900 : NasehColors.bgSurface,
        borderRadius: BorderRadius.circular(NasehRadius.lg),
        border: Border.all(
          color: current ? NasehColors.brand500 : NasehColors.lineDefault,
          width: current ? 2 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  planNames[plan.code]!,
                  style: NasehTextStyles.h3.copyWith(color: foreground),
                ),
              ),
              if (current)
                Text(
                  'خطتك',
                  style: NasehTextStyles.captionMedium.copyWith(
                    color: NasehColors.brand400,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                price == 0
                    ? 'ببلاش'
                    : formatPiastres(price).replaceAll(' ج.م', ''),
                style: NasehTextStyles.numberL.copyWith(color: foreground),
              ),
              if (price > 0) ...[
                const SizedBox(width: 6),
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    yearly ? 'ج.م / سنة' : 'ج.م / شهر',
                    style: NasehTextStyles.caption.copyWith(color: muted),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),
          for (final line in planHighlights(plan.limits))
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                children: [
                  const LucideIcon(
                    Lucide.check,
                    size: 16,
                    color: NasehColors.brand500,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      line,
                      style: NasehTextStyles.body.copyWith(color: foreground),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
