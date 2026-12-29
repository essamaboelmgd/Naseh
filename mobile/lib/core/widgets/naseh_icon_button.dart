import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/tokens.g.dart';
import '../theme/naseh_palette.dart';
import '../localization/naseh_localizations.dart';

enum NasehIconStyle { white, soft, ink, brand, brandSoft, onBrand }

/// The round icon button of the Components page.
class NasehIconButton extends StatelessWidget {
  const NasehIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.style = NasehIconStyle.white,
    this.size = 40,
  });

  final LucideIconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final NasehIconStyle style;
  final double size;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final (background, foreground) = switch (style) {
      NasehIconStyle.white => (palette.surface, palette.ink),
      NasehIconStyle.soft => (palette.soft, palette.ink),
      NasehIconStyle.ink => (palette.ink, palette.onInk),
      NasehIconStyle.brand => (NasehColors.brand500, Colors.white),
      NasehIconStyle.brandSoft => (
        context.tone(NasehColors.brand50),
        context.tone(NasehColors.brand600),
      ),
      NasehIconStyle.onBrand => (const Color(0x33FFFFFF), Colors.white),
    };
    return Tooltip(
      message: nasehTranslate(context, tooltip),
      child: Material(
        color: background,
        shape: CircleBorder(
          side: style == NasehIconStyle.white
              ? BorderSide(color: palette.line)
              : BorderSide.none,
        ),
        child: InkWell(
          onTap: onPressed,
          customBorder: const CircleBorder(),
          child: SizedBox.square(
            dimension: size,
            child: Center(child: LucideIcon(icon, size: 20, color: foreground)),
          ),
        ),
      ),
    );
  }
}
