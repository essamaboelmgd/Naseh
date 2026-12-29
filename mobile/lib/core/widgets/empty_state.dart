import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import 'naseh_card.dart';

/// Icon in a green circle, a title, a line of help and an optional action.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.body,
    this.action,
  });

  final LucideIconData icon;
  final String title;
  final String body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: NasehCard(
        radius: NasehShape.dialog,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        child: Column(
          children: [
            Container(
              width: 72,
              height: 72,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: context.tone(NasehColors.brand50),
                shape: BoxShape.circle,
              ),
              child: LucideIcon(icon, size: 32, color: NasehColors.brand500),
            ),
            const SizedBox(height: 12),
            NasehText(title, textAlign: TextAlign.center, style: NasehType.h2),
            const SizedBox(height: 12),
            NasehText(
              body,
              textAlign: TextAlign.center,
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            if (action != null) ...[const SizedBox(height: 16), action!],
          ],
        ),
      ),
    );
  }
}
