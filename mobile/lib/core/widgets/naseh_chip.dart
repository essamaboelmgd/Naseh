import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';

/// A pill that can be picked: white when idle, ink when selected.
class NasehChip extends StatelessWidget {
  const NasehChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.icon,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final LucideIconData? icon;

  @override
  Widget build(BuildContext context) {
    final foreground = selected ? Colors.white : NasehColors.ink900;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? NasehColors.ink900 : NasehColors.bgSurface,
        shape: StadiumBorder(
          side: selected
              ? BorderSide.none
              : const BorderSide(color: NasehColors.lineDefault),
        ),
        child: InkWell(
          onTap: onTap,
          customBorder: const StadiumBorder(),
          child: Padding(
            padding: EdgeInsets.symmetric(
              horizontal: selected ? 14 : 15,
              vertical: selected ? 8 : 9,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  LucideIcon(icon!, size: 16, color: foreground),
                  const SizedBox(width: 6),
                ],
                Text(
                  label,
                  style: NasehType.captionMedium.copyWith(color: foreground),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The grey track with one white segment.
class NasehSegments<T> extends StatelessWidget {
  const NasehSegments({
    super.key,
    required this.options,
    required this.selected,
    required this.onSelected,
    this.enabled = true,
  });

  final Map<T, String> options;
  final T selected;
  final ValueChanged<T> onSelected;

  /// Greys the track out and ignores taps.
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: NasehColors.bgSoft,
          borderRadius: BorderRadius.circular(NasehRadius.pill),
        ),
        child: Row(
          children: [
            for (final (index, entry) in options.entries.indexed) ...[
              if (index > 0) const SizedBox(width: 2),
              Expanded(child: _segment(entry.key, entry.value)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _segment(T value, String label) {
    final active = value == selected;
    return Semantics(
      button: true,
      selected: active,
      child: Material(
        color: active ? NasehColors.bgSurface : Colors.transparent,
        shape: const StadiumBorder(),
        child: InkWell(
          onTap: enabled ? () => onSelected(value) : null,
          customBorder: const StadiumBorder(),
          child: Container(
            height: 33,
            alignment: Alignment.center,
            child: Text(
              label,
              style: active
                  ? NasehType.bodyStrong
                  : NasehType.captionMedium.copyWith(color: NasehColors.ink600),
            ),
          ),
        ),
      ),
    );
  }
}
