import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import 'habit_text.dart';

class HabitEmpty extends StatelessWidget {
  const HabitEmpty({
    super.key,
    required this.busy,
    required this.onSuggestion,
    required this.onAdd,
  });

  final bool busy;
  final void Function(String icon, String title) onSuggestion;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Column(
      spacing: 10,
      children: [
        EmptyState(
          icon: Lucide.listChecks,
          title: tr('ابدأ أول عادة', 'Start your first habit'),
          body: tr(
            'دوس على اقتراح وهيتضاف على طول، أو اعمل عادتك بنفسك.',
            'Tap a suggestion to add it right away, or make your own.',
          ),
          action: NasehButton(
            label: tr('عادة جديدة', 'New habit'),
            icon: Lucide.plus,
            onPressed: onAdd,
          ),
        ),
        for (final (icon, title) in habitSuggestions)
          NasehCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            radius: NasehShape.tile,
            onTap: busy ? null : () => onSuggestion(icon, title),
            child: Row(
              spacing: 12,
              children: [
                LucideIcon(habitIcon(icon), size: 20, color: palette.brandInk),
                Expanded(child: Text(title, style: NasehType.bodyStrong)),
                LucideIcon(Lucide.plus, size: 18, color: palette.muted),
              ],
            ),
          ),
      ],
    );
  }
}
