import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';

enum NasehButtonVariant { primary, brand, secondary, danger }

/// Pill button from the design system. Shows a spinner and ignores taps while [loading].
class NasehButton extends StatelessWidget {
  const NasehButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = NasehButtonVariant.primary,
    this.loading = false,
    this.icon,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final NasehButtonVariant variant;
  final bool loading;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = switch (variant) {
      NasehButtonVariant.primary => (NasehColors.ink900, Colors.white),
      NasehButtonVariant.brand => (NasehColors.brand500, Colors.white),
      NasehButtonVariant.secondary => (
        NasehColors.bgSurface,
        NasehColors.ink900,
      ),
      NasehButtonVariant.danger => (
        NasehColors.danger50,
        NasehColors.danger500,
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
        minimumSize: const Size(0, 56),
        padding: const EdgeInsets.symmetric(horizontal: 24),
        textStyle: NasehTextStyles.h3,
        shape: const StadiumBorder(),
        side: variant == NasehButtonVariant.secondary
            ? const BorderSide(color: NasehColors.lineDefault)
            : null,
      ),
      child: loading
          ? SizedBox.square(
              dimension: 22,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: foreground,
              ),
            )
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: 20),
                  const SizedBox(width: 8),
                ],
                Flexible(child: Text(label, overflow: TextOverflow.ellipsis)),
              ],
            ),
    );

    return Semantics(
      button: true,
      enabled: enabled,
      label: loading ? '$label، جاري التحميل' : null,
      child: expand ? SizedBox(width: double.infinity, child: button) : button,
    );
  }
}
