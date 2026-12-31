import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/plan_models.dart';
import 'plan_style.dart';

/// The five colours of the score scale, as the frame draws them left to right.
/// A row reads right to left here, so [HealthCard] lays them out reversed.
const _scale = [
  NasehColors.brand400,
  NasehColors.brand500,
  NasehColors.accent500,
  NasehColors.warning500,
  NasehColors.danger500,
];

/// The dark card with the score out of 100 and the next step.
class HealthCard extends StatelessWidget {
  const HealthCard({super.key, required this.health});

  final HealthScore health;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).onDeep,
    );
    final score = health.score;
    final step = health.nextStep?.message;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: NasehPalette.of(context).deep,
        borderRadius: BorderRadius.circular(NasehShape.dialog),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 6,
              children: [
                NasehText(
                  'صحتك المالية',
                  style: NasehType.body.copyWith(
                    color: NasehPalette.of(context).onDeep,
                  ),
                ),
                if (health.delta != null && health.delta != 0)
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: _DeltaBadge(delta: health.delta!),
                  ),
              ],
            ),
          ),
          if (score == null)
            NasehText(
              'لسه مفيش بيانات كفاية نحسب بيها صحتك المالية.',
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).onDeep,
              ),
            )
          else
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 8,
              children: [
                Text(
                  formatCount(score),
                  textDirection: TextDirection.ltr,
                  style: NasehType.display.copyWith(
                    color: Colors.white,
                    height: 1.1,
                  ),
                ),
                Flexible(
                  child: Text(
                    '/ 100 · ${health.labelText ?? ''}',
                    style: NasehType.h3.copyWith(
                      color: context.tone(healthLabelColor(health.label)),
                    ),
                  ),
                ),
              ],
            ),
          Row(
            spacing: 4,
            children: [
              for (final color in _scale.reversed)
                Expanded(
                  child: Container(
                    height: 8,
                    decoration: BoxDecoration(
                      color: color,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
            ],
          ),
          if (step != null) Text(step, style: muted),
        ],
      ),
    );
  }
}

class _DeltaBadge extends StatelessWidget {
  const _DeltaBadge({required this.delta});

  final int delta;

  @override
  Widget build(BuildContext context) {
    final up = delta > 0;
    return StatusPill(
      // The frame sets this label left to right: the figure first.
      label:
          '\u202D${up ? '+' : '−'}${formatCount(delta.abs())}\u202C ${tr('من الشهر اللي فات', 'since last month')}',
      color: up
          ? context.tone(NasehColors.brand600)
          : context.tone(NasehColors.danger500),
      background: up
          ? context.tone(NasehColors.brand50)
          : context.tone(NasehColors.danger50),
      icon: up ? Lucide.arrowUp : Lucide.arrowDown,
    );
  }
}

/// One pillar of the score: what it measures, the figure and the goal.
class PillarCard extends StatelessWidget {
  const PillarCard({super.key, required this.component});

  final HealthComponent component;

  @override
  Widget build(BuildContext context) {
    final color = context.textTone(healthColor(component.status));
    return NasehCard(
      radius: 20,
      padding: const EdgeInsets.all(14),
      child: SizedBox(
        width: double.infinity,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 6,
          children: [
            Row(
              spacing: 8,
              children: [
                Expanded(
                  child: Text(
                    healthTitles[component.key]!,
                    style: NasehType.captionMedium.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ),
                LucideIcon(healthIcons[component.key]!, size: 18, color: color),
              ],
            ),
            Text(
              healthValue(component),
              style: NasehType.numberM,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              spacing: 3,
              children: [
                Flexible(
                  child: Text(
                    healthGoal(component),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(color: color),
                  ),
                ),
                if (component.status == HealthStatus.good)
                  LucideIcon(Lucide.check, size: 12, color: color),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
