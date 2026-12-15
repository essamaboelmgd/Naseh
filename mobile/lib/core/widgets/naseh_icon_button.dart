import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/tokens.g.dart';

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
    final (background, foreground) = switch (style) {
      NasehIconStyle.white => (NasehColors.bgSurface, NasehColors.ink900),
      NasehIconStyle.soft => (NasehColors.bgSoft, NasehColors.ink900),
      NasehIconStyle.ink => (NasehColors.ink900, Colors.white),
      NasehIconStyle.brand => (NasehColors.brand500, Colors.white),
      NasehIconStyle.brandSoft => (NasehColors.brand50, NasehColors.brand600),
      NasehIconStyle.onBrand => (const Color(0x33FFFFFF), Colors.white),
    };
    return Tooltip(
      message: tooltip,
      child: Material(
        color: background,
        shape: CircleBorder(
          side: style == NasehIconStyle.white
              ? const BorderSide(color: NasehColors.lineDefault)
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
