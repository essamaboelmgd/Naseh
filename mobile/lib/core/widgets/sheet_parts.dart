import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import 'naseh_button.dart';
import 'naseh_icon_button.dart';
import 'naseh_select_field.dart';
import 'naseh_toggle.dart';

/// The title row of a sheet: heading, an optional line under it and a round
/// close button, set the way the Components page sets its headers.
class SheetHeader extends StatelessWidget {
  const SheetHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.onClose,
    this.padding = const EdgeInsets.fromLTRB(24, 4, 24, 12),
  });

  final String title;
  final String? subtitle;

  /// Shows the close button when set.
  final VoidCallback? onClose;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NasehText(title, style: NasehType.h2),
                if (subtitle != null)
                  NasehText(
                    subtitle!,
                    style: NasehType.body.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
              ],
            ),
          ),
          if (onClose != null) ...[
            const SizedBox(width: 12),
            NasehIconButton(
              icon: Lucide.close,
              tooltip: 'اقفل',
              style: NasehIconStyle.soft,
              size: 36,
              onPressed: onClose,
            ),
          ],
        ],
      ),
    );
  }
}

/// An icon for the edge of a text field, sized for the 52px field.
class FieldIcon extends StatelessWidget {
  const FieldIcon(this.icon, {super.key});

  final LucideIconData icon;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 48,
    height: 48,
    child: Center(child: LucideIcon(icon, size: 20)),
  );
}

/// A compact select field shared by the app's forms.
class NasehDropdown<T> extends StatelessWidget {
  const NasehDropdown({
    super.key,
    required this.items,
    required this.onChanged,
    this.value,
    this.hint,
    this.errorText,
  });

  final List<DropdownMenuItem<T>> items;
  final ValueChanged<T?>? onChanged;
  final T? value;
  final String? hint;
  final String? errorText;

  @override
  Widget build(BuildContext context) => NasehSelectField<T>(
    key: ValueKey(value),
    initialValue: items.any((item) => item.value == value) ? value : null,
    items: items,
    onChanged: onChanged,
    hint: hint == null ? null : NasehText(hint!),
    title: hint,
    decoration: InputDecoration(errorText: errorText),
  );
}

/// A label with a switch at the far side, for the options of a form.
class SwitchRow extends StatelessWidget {
  const SwitchRow({
    super.key,
    required this.title,
    required this.value,
    required this.onChanged,
    this.subtitle,
  });

  final String title;
  final String? subtitle;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final changed = onChanged;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      excludeFromSemantics: true,
      onTap: changed == null ? null : () => changed(!value),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NasehText(title, style: NasehType.body),
                  if (subtitle != null)
                    NasehText(
                      subtitle!,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Opacity(
              opacity: changed == null ? 0.45 : 1,
              child: NasehToggle(value: value, onChanged: changed ?? (_) {}),
            ),
          ],
        ),
      ),
    );
  }
}

/// The main action of a form or sheet: the ink button with a check.
class SubmitButton extends StatelessWidget {
  const SubmitButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.loading = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;

  @override
  Widget build(BuildContext context) => NasehButton(
    label: label,
    icon: Lucide.check,
    loading: loading,
    onPressed: onPressed,
  );
}

/// Asks to confirm something. Completes with true only when confirmed.
Future<bool> showNasehConfirm(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String cancelLabel = 'إلغاء',
  bool destructive = true,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            NasehText(title, style: NasehType.h2),
            const SizedBox(height: 8),
            Text(
              message,
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            const SizedBox(height: 20),
            Row(
              spacing: 10,
              children: [
                Expanded(
                  child: NasehButton(
                    label: confirmLabel,
                    size: NasehButtonSize.medium,
                    variant: destructive
                        ? NasehButtonVariant.danger
                        : NasehButtonVariant.primary,
                    onPressed: () => Navigator.pop(context, true),
                  ),
                ),
                Expanded(
                  child: NasehButton(
                    label: cancelLabel,
                    size: NasehButtonSize.medium,
                    variant: NasehButtonVariant.secondary,
                    onPressed: () => Navigator.pop(context, false),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
  return confirmed == true;
}
