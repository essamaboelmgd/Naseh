import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/chrome_text_scale.dart';
import 'habit_text.dart';

/// A month as weeks that start on Saturday.
class HabitCalendar extends StatelessWidget {
  const HabitCalendar({super.key, required this.dates, required this.cell});

  /// Every day of the month, in order.
  final List<String> dates;
  final Widget Function(String date) cell;

  @override
  Widget build(BuildContext context) {
    final lead = dates.isEmpty ? 0 : weekColumn(dates.first);
    final slots = <String?>[...List.filled(lead, null), ...dates];
    while (slots.length % 7 != 0) {
      slots.add(null);
    }
    final muted = NasehType.micro.copyWith(
      color: NasehPalette.of(context).muted,
    );
    Widget week(List<Widget> children) => Row(
      spacing: 2,
      children: [for (final child in children) Expanded(child: child)],
    );
    return ChromeTextScale(
      child: Column(
        spacing: 4,
        children: [
          ExcludeSemantics(
            child: week([
              for (final weekday in weekOrder)
                FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(weekdayName(weekday), style: muted),
                ),
            ]),
          ),
          for (var start = 0; start < slots.length; start += 7)
            week([
              for (final date in slots.sublist(start, start + 7))
                SizedBox(height: 48, child: date == null ? null : cell(date)),
            ]),
        ],
      ),
    );
  }
}

/// The tappable box of one day: a number with a small mark under it.
class HabitDayCell extends StatelessWidget {
  const HabitDayCell({
    super.key,
    required this.date,
    required this.label,
    required this.mark,
    required this.fill,
    required this.border,
    required this.ink,
    required this.onTap,
    this.selected = false,
    this.checked,
  });

  final String date;
  final String label;
  final Widget mark;
  final Color? fill;
  final Color border;
  final Color ink;
  final VoidCallback? onTap;
  final bool selected;
  final bool? checked;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(NasehShape.buttonS);
    return Semantics(
      button: checked == null,
      checked: checked,
      enabled: onTap != null,
      selected: selected,
      label: label,
      onTap: onTap,
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: Ink(
          decoration: BoxDecoration(
            color: fill,
            borderRadius: radius,
            border: Border.all(
              color: selected ? NasehPalette.of(context).ink : border,
              width: selected ? 2 : 1,
            ),
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              children: [
                Text(
                  '${keyDate(date).day}',
                  style: NasehType.captionMedium.copyWith(color: ink),
                ),
                SizedBox(height: 14, child: Center(child: mark)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
