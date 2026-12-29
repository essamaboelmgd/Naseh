import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import '../localization/app_language.dart';
import '../localization/naseh_localizations.dart';

/// Dots showing how many PIN digits were entered.
class PinDots extends StatelessWidget {
  const PinDots({
    super.key,
    required this.filled,
    this.length = 6,
    this.hasError = false,
  });

  final int filled;
  final int length;
  final bool hasError;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      label: tr('اتكتب $filled من $length', '$filled of $length entered'),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          for (var i = 0; i < length; i++) ...[
            if (i > 0) const SizedBox(width: 14),
            AnimatedContainer(
              duration: const Duration(milliseconds: 120),
              width: 16,
              height: 16,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: hasError
                    ? context.tone(NasehColors.danger500)
                    : i < filled
                    ? NasehColors.brand500
                    : palette.surface,
                border: Border.all(
                  color: hasError
                      ? context.tone(NasehColors.danger500)
                      : i < filled
                      ? NasehColors.brand500
                      : palette.line,
                  width: 1.5,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Numeric keypad. Digits are laid out like a phone dial pad in both directions.
class PinPad extends StatelessWidget {
  const PinPad({
    super.key,
    required this.onDigit,
    required this.onBackspace,
    this.onBiometric,
    this.enabled = true,
  });

  final ValueChanged<String> onDigit;
  final VoidCallback onBackspace;
  final VoidCallback? onBiometric;
  final bool enabled;

  static const _gap = 10.0;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    Widget digit(String value) => _Key(
      label: value,
      enabled: enabled,
      filled: true,
      onTap: () => onDigit(value),
      child: Text(
        value,
        style: NasehType.bodyStrong.copyWith(
          fontSize: 24,
          height: 1,
          color: palette.ink,
        ),
      ),
    );

    Widget row(List<Widget> keys) => Row(
      children: [
        for (var i = 0; i < keys.length; i++) ...[
          if (i > 0) const SizedBox(width: _gap),
          Expanded(child: keys[i]),
        ],
      ],
    );

    return Directionality(
      textDirection: TextDirection.ltr,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final keys in const [
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
          ]) ...[
            row([for (final value in keys) digit(value)]),
            const SizedBox(height: _gap),
          ],
          row([
            onBiometric == null
                ? const SizedBox(height: 60)
                : _Key(
                    label: 'افتح بالبصمة',
                    enabled: enabled,
                    onTap: onBiometric!,
                    child: const LucideIcon(
                      Lucide.finger,
                      size: 26,
                      color: NasehColors.brand500,
                    ),
                  ),
            digit('0'),
            _Key(
              label: 'امسح',
              enabled: enabled,
              onTap: onBackspace,
              child: LucideIcon(Lucide.backspace, size: 24, color: palette.ink),
            ),
          ]),
        ],
      ),
    );
  }
}

class _Key extends StatelessWidget {
  const _Key({
    required this.label,
    required this.onTap,
    required this.child,
    required this.enabled,
    this.filled = false,
  });

  final String label;
  final VoidCallback onTap;
  final Widget child;
  final bool enabled;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: nasehTranslate(context, label),
      excludeSemantics: true,
      child: Material(
        color: filled ? NasehPalette.of(context).surface : Colors.transparent,
        borderRadius: BorderRadius.circular(NasehRadius.md),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: enabled
              ? () {
                  HapticFeedback.selectionClick();
                  onTap();
                }
              : null,
          child: SizedBox(height: 60, child: Center(child: child)),
        ),
      ),
    );
  }
}
