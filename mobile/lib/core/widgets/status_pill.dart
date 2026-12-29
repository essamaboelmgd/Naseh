import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import '../localization/naseh_localizations.dart';

/// The design's badge: a small coloured label for a status.
class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    required this.color,
    required this.background,
    this.icon,
    this.trailingIcon,
  });

  final String label;
  final Color color;
  final Color background;
  final LucideIconData? icon;
  final LucideIconData? trailingIcon;

  @override
  Widget build(BuildContext context) {
    final color = context.textTone(this.color);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: context.tone(background),
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            LucideIcon(icon!, size: 12, color: color),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: NasehText(
              label,
              style: NasehType.micro.copyWith(color: color),
            ),
          ),
          if (trailingIcon != null) ...[
            const SizedBox(width: 3),
            LucideIcon(trailingIcon!, size: 11, color: color),
          ],
        ],
      ),
    );
  }
}
