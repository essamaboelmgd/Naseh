import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../application/habit_ticks.dart';
import '../data/habits_repository.dart';
import 'habit_actions.dart';
import 'habit_row.dart';
import 'habit_text.dart';

/// The habits that count on the chosen day.
class HabitList extends ConsumerWidget {
  const HabitList({
    super.key,
    required this.data,
    required this.date,
    required this.month,
    required this.onOpen,
    required this.onOrder,
  });

  final HabitMonth data;
  final String? date;

  /// The month the screen asked for, null for the current one.
  final String? month;
  final ValueChanged<Habit> onOpen;
  final VoidCallback onOrder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ticks = ref.watch(habitTicksProvider);
    final day = date;
    final habits = day == null
        ? const <Habit>[]
        : [
            for (final habit in data.habits)
              if (countsOn(habit, day, isChecked(ticks, habit, day))) habit,
          ];
    final title = day == data.today
        ? tr('عادات النهارده', 'Today’s habits')
        : day == null
        ? tr('مفيش أيام في الشهر ده', 'No days in this month yet')
        : dayTitle(day);
    return NasehCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
            child: Row(
              spacing: 8,
              children: [
                Expanded(child: Text(title, style: NasehType.h3)),
                NasehButton(
                  label: tr('ترتيب', 'Reorder'),
                  variant: NasehButtonVariant.soft,
                  size: NasehButtonSize.medium,
                  expand: false,
                  onPressed: onOrder,
                ),
              ],
            ),
          ),
          for (final (index, habit) in habits.indexed) ...[
            if (index > 0)
              Divider(height: 1, color: NasehPalette.of(context).line),
            HabitRow(
              key: ValueKey('${habit.id}-$day'),
              habit: habit,
              checked: isChecked(ticks, habit, day!),
              onToggle: () => tickHabit(
                context,
                ref,
                habit,
                day,
                !isChecked(ref.read(habitTicksProvider), habit, day),
                month: month,
              ),
              onOpen: () => onOpen(habit),
            ),
          ],
          if (habits.isEmpty)
            Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                spacing: 8,
                children: [
                  const LucideIcon(Lucide.info, size: 18),
                  Expanded(
                    child: Text(
                      tr('مفيش عادات في اليوم ده.', 'No habits on this day.'),
                      style: NasehType.caption,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
