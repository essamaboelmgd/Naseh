import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/chrome_text_scale.dart';
import 'habit_text.dart';

/// Ten icons with their names, one chosen.
class HabitIconPicker extends StatelessWidget {
  const HabitIconPicker({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final String selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = (constraints.maxWidth - 4 * 8) / 5;
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final entry in habitIconNames.entries)
              Semantics(
                inMutuallyExclusiveGroup: true,
                checked: entry.key == selected,
                label: entry.value,
                onTap: () => onSelected(entry.key),
                excludeSemantics: true,
                child: InkWell(
                  key: ValueKey('icon-${entry.key}'),
                  onTap: () => onSelected(entry.key),
                  borderRadius: BorderRadius.circular(NasehShape.field),
                  child: Container(
                    width: width,
                    constraints: const BoxConstraints(minHeight: 64),
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: entry.key == selected ? palette.brandSoft : null,
                      border: Border.all(
                        width: 2,
                        color: entry.key == selected
                            ? palette.brandInk
                            : palette.line,
                      ),
                      borderRadius: BorderRadius.circular(NasehShape.field),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      spacing: 4,
                      children: [
                        LucideIcon(
                          habitIcon(entry.key),
                          size: 22,
                          color: palette.brandInk,
                        ),
                        ChromeTextScale(
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(entry.value, style: NasehType.micro),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class HabitWeekdayPicker extends StatelessWidget {
  const HabitWeekdayPicker({
    super.key,
    required this.selected,
    required this.onChanged,
  });

  final Set<int> selected;
  final ValueChanged<Set<int>> onChanged;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final day in weekOrder)
          Semantics(
            checked: selected.contains(day),
            label: weekdayName(day),
            onTap: () => _toggle(day),
            excludeSemantics: true,
            child: Material(
              color: selected.contains(day)
                  ? palette.brandInk
                  : palette.surface,
              shape: StadiumBorder(
                side: BorderSide(
                  color: selected.contains(day)
                      ? palette.brandInk
                      : palette.line,
                ),
              ),
              child: InkWell(
                key: ValueKey('weekday-$day'),
                onTap: () => _toggle(day),
                customBorder: const StadiumBorder(),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    minHeight: 48,
                    minWidth: 64,
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Center(
                      widthFactor: 1,
                      heightFactor: 1,
                      child: Text(
                        weekdayName(day),
                        style: NasehType.captionMedium.copyWith(
                          color: selected.contains(day)
                              ? palette.surface
                              : palette.muted,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  void _toggle(int day) => onChanged(
    selected.contains(day) ? ({...selected}..remove(day)) : {...selected, day},
  );
}

/// The start day, shown written out; tapping opens the date picker.
class HabitDateField extends StatelessWidget {
  const HabitDateField({super.key, required this.value, required this.onTap});

  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    key: const ValueKey('habit-start'),
    onTap: onTap,
    borderRadius: BorderRadius.circular(NasehShape.field),
    child: InputDecorator(
      decoration: const InputDecoration(),
      child: Row(
        spacing: 10,
        children: [
          const LucideIcon(Lucide.calendar, size: 18),
          Expanded(child: Text(value, style: NasehType.body)),
        ],
      ),
    ),
  );
}
