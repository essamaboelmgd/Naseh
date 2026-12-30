import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';

class PlanOfferCard extends StatelessWidget {
  const PlanOfferCard({
    super.key,
    required this.plan,
    required this.current,
    required this.locked,
    required this.onBuy,
  });

  final Plan plan;
  final bool current;
  final bool locked;
  final VoidCallback onBuy;

  @override
  Widget build(BuildContext context) {
    final terms = soldTerms(plan);
    final palette = NasehPalette.of(context);

    return Card(
      color: palette.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NasehShape.card),
        side: BorderSide(
          color: plan.highlighted ? NasehColors.brand500 : palette.line,
          width: plan.highlighted ? 2 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    localizedPlanName(plan.name, plan.nameEn),
                    style: NasehType.h3.copyWith(color: palette.ink),
                  ),
                ),
                if (current)
                  _PlanBadge(
                    label: tr('باقتك', 'Your plan'),
                    color: context.tone(NasehColors.brand50),
                    ink: context.tone(NasehColors.brand700),
                  )
                else if (plan.highlighted)
                  _PlanBadge(
                    label: tr('اختيار مميز', 'Featured'),
                    color: context.tone(NasehColors.warning50),
                    ink: context.tone(NasehColors.warning700),
                  ),
              ],
            ),
            if (plan.description.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                localizedPlanName(plan.description, plan.descriptionEn),
                style: NasehType.body.copyWith(color: palette.muted),
              ),
            ],
            const SizedBox(height: 14),
            if (plan.code == PlanCode.free)
              _PriceLine(price: 0, label: tr('على طول', 'Always'), large: true)
            else if (terms.isEmpty)
              Text(
                tr('مش متاحة للشراء', 'Not available to buy'),
                style: NasehType.bodyStrong.copyWith(color: palette.muted),
              )
            else
              for (final term in terms) ...[
                if (term != terms.first) const SizedBox(height: 6),
                _PriceLine(
                  price: term.price,
                  label: '/ ${planTermLabel(term)}',
                  large: term == terms.first,
                ),
              ],
            if (plan.code != PlanCode.free) ...[
              const SizedBox(height: 14),
              NasehButton(
                label: tr(
                  current ? 'مدّد' : 'اشترك',
                  current ? 'Extend' : 'Subscribe',
                ),
                variant: plan.highlighted
                    ? NasehButtonVariant.brand
                    : NasehButtonVariant.secondary,
                onPressed: locked || terms.isEmpty ? null : onBuy,
              ),
            ],
            const SizedBox(height: 16),
            Divider(color: palette.line, height: 1),
            const SizedBox(height: 14),
            for (final feature in planHighlights(plan.limits)) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.check_circle,
                      size: 18,
                      color: context.tone(NasehColors.brand600),
                    ),
                    const SizedBox(width: 9),
                    Expanded(child: Text(feature, style: NasehType.body)),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PriceLine extends StatelessWidget {
  const _PriceLine({
    required this.price,
    required this.label,
    required this.large,
  });

  final int price;
  final String label;
  final bool large;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.baseline,
    textBaseline: TextBaseline.alphabetic,
    children: [
      Text(
        formatMoney(price),
        style: (large ? NasehType.numberL : NasehType.bodyStrong).copyWith(
          color: NasehPalette.of(context).ink,
        ),
      ),
      const SizedBox(width: 6),
      Expanded(
        child: Text(
          label,
          style: NasehType.captionMedium.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
      ),
    ],
  );
}

class _PlanBadge extends StatelessWidget {
  const _PlanBadge({
    required this.label,
    required this.color,
    required this.ink,
  });

  final String label;
  final Color color;
  final Color ink;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
    decoration: BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(NasehRadius.sm),
    ),
    child: Text(label, style: NasehType.captionMedium.copyWith(color: ink)),
  );
}
