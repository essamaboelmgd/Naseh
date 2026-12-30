import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../data/habits_repository.dart';
import 'habit_actions.dart';
import 'habit_row.dart';

/// Drag to reorder; each move is saved, and undone if the server refuses it.
class HabitReorder extends ConsumerStatefulWidget {
  const HabitReorder({super.key, required this.habits, required this.onDone});

  final List<Habit> habits;
  final VoidCallback onDone;

  @override
  ConsumerState<HabitReorder> createState() => _HabitReorderState();
}

class _HabitReorderState extends ConsumerState<HabitReorder> {
  late List<Habit> _habits = [...widget.habits];
  bool _saving = false;

  Future<void> _move(int from, int to) async {
    final before = _habits;
    final next = [..._habits];
    next.insert(to, next.removeAt(from));
    setState(() {
      _habits = next;
      _saving = true;
    });
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(habitsRepositoryProvider).order([
        for (final habit in next) habit.id,
      ]);
      if (mounted) ref.invalidate(habitMonthProvider);
    } catch (error) {
      if (mounted) setState(() => _habits = before);
      showHabitError(messenger, errorMessage(error));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => ReorderableListView.builder(
    padding: const EdgeInsets.fromLTRB(20, 12, 20, 40),
    buildDefaultDragHandles: false,
    header: Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        spacing: 8,
        children: [
          Expanded(
            child: Text(
              tr('رتّب العادات', 'Reorder habits'),
              style: NasehType.h2,
            ),
          ),
          NasehButton(
            label: tr('خلصت', 'Done'),
            size: NasehButtonSize.medium,
            expand: false,
            loading: _saving,
            onPressed: widget.onDone,
          ),
        ],
      ),
    ),
    itemCount: _habits.length,
    onReorderItem: _saving ? (_, _) {} : _move,
    itemBuilder: (context, index) {
      final habit = _habits[index];
      return Padding(
        key: ValueKey(habit.id),
        padding: const EdgeInsets.only(bottom: 8),
        child: NasehCard(
          padding: const EdgeInsetsDirectional.fromSTEB(12, 8, 4, 8),
          child: Row(
            children: [
              Expanded(child: HabitTitle(habit: habit)),
              ReorderableDragStartListener(
                index: index,
                child: SizedBox.square(
                  key: ValueKey('drag-${habit.id}'),
                  dimension: 48,
                  child: Center(
                    child: LucideIcon(
                      Lucide.grip,
                      size: 20,
                      semanticLabel: tr(
                        'اسحب لترتيب ${habit.title}',
                        'Drag to move ${habit.title}',
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}
