import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/habit_ticks.dart';
import '../data/habits_repository.dart';
import 'habit_actions.dart';
import 'habit_calendar.dart';
import 'habit_form.dart';
import 'habit_month.dart';
import 'habit_row.dart';
import 'habit_text.dart';

/// One habit's month, where any day since its start can be ticked.
class HabitDetailsScreen extends ConsumerStatefulWidget {
  const HabitDetailsScreen({super.key, required this.id, this.month});

  final String id;
  final String? month;

  @override
  ConsumerState<HabitDetailsScreen> createState() => _HabitDetailsState();
}

class _HabitDetailsState extends ConsumerState<HabitDetailsScreen> {
  late String? _month = widget.month;
  HabitMonth? _last;

  Future<void> _edit(Habit habit, String today) async {
    final saved = await showHabitForm(context, today: today, editing: habit);
    if (saved == true && mounted) ref.invalidate(habitMonthProvider);
  }

  Future<void> _delete(Habit habit) async {
    if (!await deleteHabit(context, ref, habit) || !mounted) return;
    ref.invalidate(habitMonthProvider);
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(habitMonthProvider(_month));
    final ticks = ref.watch(habitTicksProvider);
    final data = _last = async.value ?? _last;
    final habit = data?.habits.where((h) => h.id == widget.id).firstOrNull;
    return Scaffold(
      appBar: NasehAppBar(
        title: tr('تفاصيل العادة', 'Habit details'),
        verbatim: true,
      ),
      body: SafeArea(
        top: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
              children: [
                if (data != null &&
                    habit == null &&
                    !async.isLoading &&
                    !async.hasError)
                  ..._gone()
                else if (data == null || habit == null)
                  AsyncBody(
                    error: async.hasError ? errorMessage(async.error!) : null,
                    onRetry: () => ref.invalidate(habitMonthProvider),
                  )
                else
                  ..._content(data, habit, ticks),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// The habit was removed, here or on another device.
  List<Widget> _gone() => [
    const SizedBox(height: 32),
    Text(
      tr('العادة دي مش موجودة.', 'This habit was not found.'),
      textAlign: TextAlign.center,
      style: NasehType.body,
    ),
    const SizedBox(height: 16),
    NasehButton(
      label: tr('رجوع', 'Back'),
      variant: NasehButtonVariant.secondary,
      onPressed: () => Navigator.of(context).maybePop(),
    ),
  ];

  List<Widget> _content(
    HabitMonth data,
    Habit habit,
    Map<(String, String), bool> ticks,
  ) => [
    NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          HabitTitle(habit: habit),
          Text(bestStreakText(habit.bestStreak), style: NasehType.bodyStrong),
        ],
      ),
    ),
    const SizedBox(height: 14),
    NasehCard(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      child: Column(
        spacing: 12,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: HabitMonthBar(
              data: data,
              onShift: (by) =>
                  setState(() => _month = shiftMonth(data.month, by)),
            ),
          ),
          HabitCalendar(
            dates: [for (final day in data.days) day.date],
            cell: (date) => _cell(data, habit, ticks, date),
          ),
        ],
      ),
    ),
    const SizedBox(height: 16),
    NasehButton(
      label: tr('تعديل', 'Edit'),
      icon: Lucide.edit,
      variant: NasehButtonVariant.secondary,
      onPressed: () => _edit(habit, data.today),
    ),
    const SizedBox(height: 10),
    NasehButton(
      label: tr('حذف', 'Delete'),
      icon: Lucide.trash,
      variant: NasehButtonVariant.danger,
      onPressed: () => _delete(habit),
    ),
  ];

  Widget _cell(
    HabitMonth data,
    Habit habit,
    Map<(String, String), bool> ticks,
    String date,
  ) {
    final palette = NasehPalette.of(context);
    final future = date.compareTo(data.today) > 0;
    final open = !future && date.compareTo(habit.startsOn) >= 0;
    final done = open && isChecked(ticks, habit, date);
    final due = open && habit.weekdays.contains(weekdayOf(date));
    final missed = due && !done && date != data.today;
    final (state, mark) = done
        ? (tr('تمت', 'done'), Lucide.check)
        : missed
        ? (tr('ما اتعملتش', 'missed'), Lucide.close)
        : due
        ? (tr('لسه', 'not done yet'), null)
        : open
        ? (tr('مش مطلوبة', 'not scheduled'), null)
        : future
        ? (tr('لسه جاي', 'in the future'), null)
        : (tr('قبل البداية', 'before the start day'), null);
    final ink = done
        ? palette.surface
        : missed
        ? palette.muted
        : open
        ? palette.ink
        : palette.subtle;
    return HabitDayCell(
      key: ValueKey('cell-$date'),
      date: date,
      label: tr('${shortDay(date)}، $state', '${shortDay(date)}, $state'),
      checked: open ? done : null,
      fill: done
          ? palette.brandInk
          : missed
          ? palette.soft
          : null,
      border: done
          ? palette.brandInk
          : missed
          ? palette.line
          : due
          ? palette.brandInk
          : open
          ? palette.line
          : Colors.transparent,
      ink: ink,
      mark: mark == null
          ? Text(
              open && !due ? '–' : '',
              style: NasehType.micro.copyWith(color: ink),
            )
          : LucideIcon(mark, size: 12, color: ink),
      onTap: open
          ? () => tickHabit(context, ref, habit, date, !done, month: _month)
          : null,
    );
  }
}
