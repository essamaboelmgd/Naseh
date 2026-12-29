import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/plan_models.dart';
import 'plan_style.dart';

/// «إزاي بنحسبها»: each pillar with its share of the score and why it stands
/// where it does, in the server's words.
Future<void> showHealthExplainer(BuildContext context, HealthScore health) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => _Explainer(health: health),
    );

class _Explainer extends StatelessWidget {
  const _Explainer({required this.health});

  final HealthScore health;

  @override
  Widget build(BuildContext context) {
    final ordered = [
      for (final key in healthOrder)
        ...health.components.where((component) => component.key == key),
    ];
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 14,
        children: [
          SheetHeader(
            title: 'إزاي بنحسب صحتك المالية',
            subtitle: 'الدرجة من 100 من خمس حاجات، كل واحدة بوزنها.',
            padding: const EdgeInsets.only(bottom: 4),
            onClose: () => Navigator.pop(context),
          ),
          for (final component in ordered) _Line(component: component),
        ],
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.component});

  final HealthComponent component;

  @override
  Widget build(BuildContext context) {
    final color = context.textTone(healthColor(component.status));
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 12,
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: NasehPalette.of(context).soft,
            borderRadius: BorderRadius.circular(12),
          ),
          alignment: Alignment.center,
          child: LucideIcon(
            healthIcons[component.key]!,
            size: 20,
            color: color,
          ),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 2,
            children: [
              Text(
                '${healthTitles[component.key]!} · ${formatPercent(component.weight)}',
                style: NasehType.bodyStrong,
              ),
              Text(
                component.reason,
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
