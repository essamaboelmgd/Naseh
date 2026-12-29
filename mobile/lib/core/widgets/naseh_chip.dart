import 'chrome_text_scale.dart';
import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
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
    final palette = NasehPalette.of(context);
    final foreground = selected ? palette.onInk : palette.ink;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? palette.ink : palette.surface,
        shape: StadiumBorder(
          side: selected ? BorderSide.none : BorderSide(color: palette.line),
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
                NasehText(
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
          color: NasehPalette.of(context).soft,
          borderRadius: BorderRadius.circular(NasehRadius.pill),
        ),
        child: Row(
          children: [
            for (final (index, entry) in options.entries.indexed) ...[
              if (index > 0) const SizedBox(width: 2),
              Expanded(child: _segment(context, entry.key, entry.value)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _segment(BuildContext context, T value, String label) {
    final active = value == selected;
    return Semantics(
      button: true,
      selected: active,
      child: Material(
        color: active ? NasehPalette.of(context).surface : Colors.transparent,
        shape: const StadiumBorder(),
        child: InkWell(
          onTap: enabled ? () => onSelected(value) : null,
          customBorder: const StadiumBorder(),
          child: Container(
            height: 33,
            alignment: Alignment.center,
            child: ChromeTextScale(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: NasehText(
                  label,
                  maxLines: 1,
                  style: active
                      ? NasehType.bodyStrong
                      : NasehType.captionMedium.copyWith(
                          color: NasehPalette.of(context).muted,
                        ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
