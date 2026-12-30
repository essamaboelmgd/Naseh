import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../data/habits_repository.dart';
import 'habit_text.dart';

/// The tile with the habit's icon, its name and streak.
class HabitTitle extends StatelessWidget {
  const HabitTitle({super.key, required this.habit});

  final Habit habit;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Row(
      spacing: 12,
      children: [
        Container(
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: palette.brandSoft,
            borderRadius: BorderRadius.circular(NasehShape.field),
          ),
          child: LucideIcon(
            habitIcon(habit.icon),
            size: 22,
            color: palette.brandInk,
          ),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(habit.title, style: NasehType.bodyStrong),
              Text(
                streakText(habit.streak),
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// One tap anywhere on the row ticks; the chevron opens the habit.
class HabitRow extends StatelessWidget {
  const HabitRow({
    super.key,
    required this.habit,
    required this.checked,
    required this.onToggle,
    required this.onOpen,
  });

  final Habit habit;
  final bool checked;
  final VoidCallback onToggle;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Row(
      children: [
        Expanded(
          child: Semantics(
            checked: checked,
            label: habit.title,
            value: streakText(habit.streak),
            onTap: onToggle,
            excludeSemantics: true,
            child: InkWell(
              key: ValueKey('tick-${habit.id}'),
              onTap: onToggle,
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(14, 12, 4, 12),
                child: Row(
                  spacing: 12,
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: checked ? palette.brandInk : null,
                        shape: BoxShape.circle,
                        border: Border.all(
                          width: 2,
                          color: checked ? palette.brandInk : palette.subtle,
                        ),
                      ),
                      child: checked
                          ? LucideIcon(
                              Lucide.check,
                              size: 16,
                              color: palette.surface,
                            )
                          : null,
                    ),
                    Expanded(child: HabitTitle(habit: habit)),
                  ],
                ),
              ),
            ),
          ),
        ),
        IconButton(
          key: ValueKey('open-${habit.id}'),
          tooltip: tr('تفاصيل ${habit.title}', 'Details of ${habit.title}'),
          constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
          onPressed: onOpen,
          icon: LucideIcon(
            forwardChevron(context),
            size: 20,
            color: palette.muted,
          ),
        ),
        const SizedBox(width: 4),
      ],
    );
  }
}
