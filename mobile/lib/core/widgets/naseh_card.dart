import 'package:material_ui/material_ui.dart';
import '../localization/naseh_localizations.dart';

import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';

/// The design's panel: white with a hairline, or a soft grey fill.
class NasehCard extends StatelessWidget {
  const NasehCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = NasehShape.card,
    this.color,
    this.bordered = true,
    this.onTap,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final Color? color;
  final bool bordered;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final content = Padding(
      // The hairline is inside the design's padding box.
      padding: padding.add(EdgeInsets.all(bordered ? 1 : 0)),
      child: child,
    );
    return Material(
      color: color ?? palette.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: bordered ? BorderSide(color: palette.line) : BorderSide.none,
      ),
      clipBehavior: Clip.antiAlias,
      child: onTap == null ? content : InkWell(onTap: onTap, child: content),
    );
  }
}

/// A card title with an optional link at the far side.
class SectionHeader extends StatelessWidget {
  const SectionHeader({
    super.key,
    required this.title,
    this.action,
    this.onTap,
  });

  final String title;
  final String? action;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(child: NasehText(title, style: NasehType.h3)),
        if (action != null)
          InkWell(
            onTap: onTap,
            child: NasehText(
              action!,
              style: NasehType.captionMedium.copyWith(
                color: NasehColors.brand600,
              ),
            ),
          ),
      ],
    );
  }
}

/// The grab bar at the top of a sheet.
class SheetHandle extends StatelessWidget {
  const SheetHandle({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 40,
        height: 5,
        decoration: BoxDecoration(
          color: NasehPalette.of(context).line,
          borderRadius: BorderRadius.circular(9),
        ),
      ),
    );
  }
}
