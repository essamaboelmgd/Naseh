import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';
import 'premium_parts.dart';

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
    final top = MediaQuery.paddingOf(context).top;

    return Scaffold(
      backgroundColor: NasehColors.bgSurface,
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: BrandGradientBox(
              angle: 129.97,
              padding: EdgeInsets.fromLTRB(24, top + 12, 24, 28),
              child: PremiumHeader(onClose: () => Navigator.maybePop(context)),
            ),
          ),
          SliverFillRemaining(
            hasScrollBody: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 30),
              child: plans.when(
                data: (items) => _Body(
                  plan: items
                      .where((p) => p.code == PlanCode.premium)
                      .firstOrNull,
                  yearly: _yearly,
                  onSelect: (yearly) => setState(() => _yearly = yearly),
                ),
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => Center(
                  child: Text(
                    errorMessage(error),
                    textAlign: TextAlign.center,
                    style: NasehType.body,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Body extends StatelessWidget {
  const _Body({
    required this.plan,
    required this.yearly,
    required this.onSelect,
  });

  final Plan? plan;
  final bool yearly;
  final ValueChanged<bool> onSelect;

  @override
  Widget build(BuildContext context) {
    final premium = plan;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (premium != null) ...[
          for (final (index, feature) in premiumFeatures(
            premium.limits,
          ).indexed) ...[
            if (index > 0) const SizedBox(height: 12),
            FeatureRow(feature),
          ],
          const SizedBox(height: 26),
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: PriceOption(
                    title: 'سنوي',
                    price: premium.yearlyPrice,
                    note: 'بيتجدد كل سنة',
                    selected: yearly,
                    onTap: () => onSelect(true),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: PriceOption(
                    title: 'شهري',
                    price: premium.monthlyPrice,
                    note: 'بيتجدد كل شهر',
                    selected: !yearly,
                    onTap: () => onSelect(false),
                  ),
                ),
              ],
            ),
          ),
        ],
        const Spacer(),
        const SizedBox(height: 14),
        const PremiumAction(),
      ],
    );
  }
}
