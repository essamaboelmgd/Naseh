import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../icons/lucide_icon.dart';
import '../theme/tokens.g.dart';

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
    return Semantics(
      label: 'اتكتب $filled من $length',
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          for (var i = 0; i < length; i++)
            AnimatedContainer(
              duration: const Duration(milliseconds: 120),
              margin: const EdgeInsets.symmetric(horizontal: 8),
              width: 14,
              height: 14,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: hasError
                    ? NasehColors.danger500
                    : i < filled
                    ? NasehColors.ink900
                    : NasehColors.lineDefault,
              ),
            ),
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

  @override
  Widget build(BuildContext context) {
    Widget digit(String value) => _Key(
      label: value,
      enabled: enabled,
      onTap: () => onDigit(value),
      child: Text(value, style: NasehTextStyles.numberL),
    );

    return Directionality(
      textDirection: TextDirection.ltr,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final row in const [
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
          ])
            Row(
              children: [
                for (final value in row) Expanded(child: digit(value)),
              ],
            ),
          Row(
            children: [
              Expanded(
                child: onBiometric == null
                    ? const SizedBox(height: 72)
                    : _Key(
                        label: 'افتح بالبصمة',
                        enabled: enabled,
                        onTap: onBiometric!,
                        child: const LucideIcon(
                          Lucide.finger,
                          size: 30,
                          color: NasehColors.brand600,
                        ),
                      ),
              ),
              Expanded(child: digit('0')),
              Expanded(
                child: _Key(
                  label: 'امسح',
                  enabled: enabled,
                  onTap: onBackspace,
                  child: const LucideIcon(
                    Lucide.backspace,
                    size: 24,
                    color: NasehColors.ink600,
                  ),
                ),
              ),
            ],
          ),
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
  });

  final String label;
  final VoidCallback onTap;
  final Widget child;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: InkResponse(
        onTap: enabled
            ? () {
                HapticFeedback.selectionClick();
                onTap();
              }
            : null,
        radius: 40,
        child: SizedBox(height: 72, child: Center(child: child)),
      ),
    );
  }
}
