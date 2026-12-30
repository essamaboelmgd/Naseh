import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import '../localization/app_language.dart';
import 'chrome_text_scale.dart';

enum NasehButtonVariant { primary, brand, secondary, soft, danger }

enum NasehButtonSize {
  large(height: 52, padding: 24, radius: NasehShape.field, icon: 20),
  medium(height: 44, padding: 18, radius: NasehRadius.sm, icon: 18),
  small(height: 34, padding: 12, radius: NasehShape.buttonS, icon: 16);

  const NasehButtonSize({
    required this.height,
    required this.padding,
    required this.radius,
    required this.icon,
  });

  final double height;
  final double padding;
  final double radius;
  final double icon;
}

/// Button from the design system. Shows a spinner and ignores taps while [loading].
class NasehButton extends StatelessWidget {
  const NasehButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = NasehButtonVariant.primary,
    this.size = NasehButtonSize.large,
    this.loading = false,
    this.icon,
    this.leading,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final NasehButtonVariant variant;
  final NasehButtonSize size;
  final bool loading;
  final LucideIconData? icon;

  /// A custom mark in place of [icon], such as a brand logo.
  final Widget? leading;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final (background, foreground) = switch (variant) {
      NasehButtonVariant.primary => (palette.ink, palette.onInk),
      NasehButtonVariant.brand => (NasehColors.brand600, Colors.white),
      NasehButtonVariant.secondary => (palette.surface, palette.ink),
      NasehButtonVariant.soft => (
        context.tone(NasehColors.brand50),
        context.tone(NasehColors.brand600),
      ),
      NasehButtonVariant.danger => (
        context.tone(NasehColors.danger50),
        context.tone(NasehColors.danger500),
      ),
    };
    final enabled = onPressed != null && !loading;

    final button = FilledButton(
      onPressed: enabled ? onPressed : null,
      style: FilledButton.styleFrom(
        backgroundColor: background,
        foregroundColor: foreground,
        disabledBackgroundColor: background.withValues(
          alpha: loading ? 1 : 0.45,
        ),
        disabledForegroundColor: foreground.withValues(
          alpha: loading ? 1 : 0.8,
        ),
        minimumSize: Size(0, size.height),
        maximumSize: Size(double.infinity, size.height),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        // A stretched button centres its label, so it can spare the padding.
        padding: EdgeInsets.symmetric(
          horizontal: expand && size != NasehButtonSize.large
              ? 8
              : size.padding,
        ),
        textStyle: size == NasehButtonSize.small
            ? NasehType.captionMedium
            : NasehType.bodyStrong,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(size.radius),
        ),
        side: variant == NasehButtonVariant.secondary
            ? BorderSide(color: palette.line)
            : null,
      ),
      child: loading
          ? SizedBox.square(
              dimension: size.icon,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: foreground,
              ),
            )
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (leading != null) ...[
                  leading!,
                  const SizedBox(width: 8),
                ] else if (icon != null) ...[
                  LucideIcon(icon!, size: size.icon),
                  const SizedBox(width: 8),
                ],
                Flexible(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: NasehText(label, maxLines: 1),
                  ),
                ),
              ],
            ),
    );

    return Semantics(
      button: true,
      enabled: enabled,
      label: loading ? tr('$label، جاري التحميل', '$label, loading') : null,
      child: ChromeTextScale(
        child: expand
            ? SizedBox(width: double.infinity, child: button)
            : button,
      ),
    );
  }
}
