import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../data/habits_repository.dart';
import 'habit_calendar.dart';
import 'habit_text.dart';
import 'habit_widgets.dart';

/// The month's name between the arrows; there is no month after today's.
class HabitMonthBar extends StatelessWidget {
  const HabitMonthBar({super.key, required this.data, required this.onShift});

  final HabitMonth data;
  final ValueChanged<int> onShift;

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final latest = data.month.compareTo(data.today.substring(0, 7)) >= 0;
    return Row(
      children: [
        NasehIconButton(
          icon: rtl ? Lucide.chevronRight : Lucide.chevronLeft,
          tooltip: tr('الشهر اللي فات', 'Previous month'),
          size: 48,
          onPressed: () => onShift(-1),
        ),
        Expanded(
          child: Semantics(
            liveRegion: true,
            child: Text(
              monthTitle(data.month),
              textAlign: TextAlign.center,
              style: NasehType.h3,
            ),
          ),
        ),
        Opacity(
          opacity: latest ? 0.35 : 1,
          child: NasehIconButton(
            icon: rtl ? Lucide.chevronLeft : Lucide.chevronRight,
            tooltip: tr('الشهر اللي بعده', 'Next month'),
            size: 48,
            onPressed: latest ? null : () => onShift(1),
          ),
        ),
      ],
    );
  }
}

class HabitHeatMap extends StatelessWidget {
  const HabitHeatMap({
    super.key,
    required this.data,
    required this.selected,
    required this.onSelect,
    required this.onShift,
  });

  final HabitMonth data;
  final String? selected;
  final ValueChanged<String> onSelect;
  final ValueChanged<int> onShift;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final counts = {for (final day in data.days) day.date: day.counts};
    return NasehCard(
      // Narrow sides, so seven days get as wide as the card allows.
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      child: Column(
        spacing: 12,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: HabitMonthBar(data: data, onShift: onShift),
          ),
          HabitCalendar(
            dates: [for (final day in data.days) day.date],
            cell: (date) {
              final percent = counts[date]!.percent;
              final full = percent == 100;
              final ink = full ? palette.surface : palette.ink;
              final future = date.compareTo(data.today) > 0;
              return HabitDayCell(
                date: date,
                label: tr(
                  '${shortDay(date)}، ${percentText(percent)}',
                  '${shortDay(date)}, ${percentText(percent)}',
                ),
                selected: date == selected,
                fill: full
                    ? palette.brandInk
                    : (percent ?? 0) > 0
                    ? palette.brandSoft
                    : percent == 0
                    ? palette.soft
                    : null,
                border: (percent ?? 0) >= 50 ? palette.brandInk : palette.line,
                ink: future ? palette.subtle : ink,
                onTap: future ? null : () => onSelect(date),
                mark: full
                    ? LucideIcon(Lucide.check, size: 12, color: ink)
                    : Text(
                        percent == null ? '' : percentText(percent),
                        style: NasehType.micro.copyWith(color: ink),
                      ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class HabitBars extends StatelessWidget {
  const HabitBars({super.key, required this.habits});

  final List<Habit> habits;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Text(
            tr('كل عادة الشهر ده', 'Each habit this month'),
            style: NasehType.h3,
          ),
          for (final habit in habits)
            MergeSemantics(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 6,
                children: [
                  Row(
                    spacing: 12,
                    children: [
                      Expanded(
                        child: Text(habit.title, style: NasehType.bodyStrong),
                      ),
                      Text(
                        percentText(habit.percent),
                        style: NasehType.bodyStrong,
                      ),
                    ],
                  ),
                  HabitBar(percent: habit.percent),
                  Text(
                    '${tr('${habit.done} من ${habit.due}', '${habit.done} of ${habit.due}')}'
                    ' · ${bestStreakText(habit.bestStreak)}',
                    style: muted,
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
