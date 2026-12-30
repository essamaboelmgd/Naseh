import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/chrome_text_scale.dart';
import '../../../core/widgets/naseh_card.dart';
import '../data/habits_repository.dart';
import 'habit_text.dart';
import 'habit_widgets.dart';

/// The shown month's days up to today, opening on the newest.
class HabitDayStrip extends StatelessWidget {
  const HabitDayStrip({
    super.key,
    required this.data,
    required this.selected,
    required this.onSelect,
  });

  static const _gap = 2.0;

  final HabitMonth data;
  final String? selected;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final days = data.days.where((day) => day.date.compareTo(data.today) <= 0);
    return NasehCard(
      padding: const EdgeInsets.all(8),
      child: SizedBox(
        width: double.infinity,
        child: LayoutBuilder(
          builder: (context, constraints) {
            // Seven days fill the card; earlier ones are a scroll away.
            final width = (constraints.maxWidth - 6 * _gap) / 7;
            return SingleChildScrollView(
              key: ValueKey('strip-${data.month}'),
              scrollDirection: Axis.horizontal,
              reverse: true,
              child: ChromeTextScale(
                child: Row(
                  spacing: _gap,
                  children: [
                    for (final day in days)
                      _Day(
                        width: width,
                        day: day,
                        selected: day.date == selected,
                        today: day.date == data.today,
                        onTap: () => onSelect(day.date),
                      ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _Day extends StatelessWidget {
  const _Day({
    required this.width,
    required this.day,
    required this.selected,
    required this.today,
    required this.onTap,
  });

  final double width;
  final HabitDay day;
  final bool selected;
  final bool today;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final percent = day.counts.percent;
    return Semantics(
      button: true,
      selected: selected,
      label: tr(
        '${dayTitle(day.date)}، ${percentText(percent)}',
        '${dayTitle(day.date)}, ${percentText(percent)}',
      ),
      onTap: onTap,
      excludeSemantics: true,
      child: InkWell(
        key: ValueKey('day-${day.date}'),
        onTap: onTap,
        borderRadius: BorderRadius.circular(NasehShape.field),
        child: Container(
          width: width,
          padding: const EdgeInsets.symmetric(vertical: 6),
          decoration: BoxDecoration(
            color: selected ? palette.brandSoft : null,
            border: Border.all(
              width: 2,
              color: selected ? palette.brandInk : Colors.transparent,
            ),
            borderRadius: BorderRadius.circular(NasehShape.field),
          ),
          child: Column(
            spacing: 4,
            children: [
              SizedBox(
                width: double.infinity,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    weekdayName(weekdayOf(day.date)),
                    style: NasehType.micro.copyWith(color: palette.muted),
                  ),
                ),
              ),
              HabitRing(
                percent: percent,
                size: 36,
                color: palette.brandInk,
                child: percent == 100
                    ? LucideIcon(
                        Lucide.check,
                        size: 16,
                        color: palette.brandInk,
                      )
                    : Text(
                        '${keyDate(day.date).day}',
                        style: NasehType.captionMedium.copyWith(
                          color: palette.ink,
                        ),
                      ),
              ),
              Container(
                width: 4,
                height: 4,
                decoration: BoxDecoration(
                  color: today ? palette.brandInk : Colors.transparent,
                  shape: BoxShape.circle,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
