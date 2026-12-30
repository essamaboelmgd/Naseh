import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../application/habit_ticks.dart';
import '../data/habits_repository.dart';

void showHabitError(ScaffoldMessengerState messenger, String message) =>
    messenger
      ..clearSnackBars()
      ..showSnackBar(SnackBar(content: Text(message)));

/// Ticks or unticks one day and says so when the server would not take it.
Future<void> tickHabit(
  BuildContext context,
  WidgetRef ref,
  Habit habit,
  String date,
  bool done, {
  required String? month,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final failure = await ref
      .read(habitTicksProvider.notifier)
      .set(habit.id, date, done, month: month);
  if (failure != null && messenger.mounted) {
    showHabitError(messenger, failure);
  }
}

/// Asks first, then deletes. Completes with true when the habit is gone.
Future<bool> deleteHabit(
  BuildContext context,
  WidgetRef ref,
  Habit habit,
) async {
  final confirmed = await showNasehConfirm(
    context,
    title: tr('حذف العادة', 'Delete habit'),
    message: tr(
      'متأكد إنك عايز تحذف «${habit.title}»؟ سجل الأيام بتاعها كله هيتمسح معاها.',
      'Delete “${habit.title}”? Its whole history will be deleted with it.',
    ),
    confirmLabel: tr('أكد الحذف', 'Confirm deletion'),
    cancelLabel: tr('إلغاء', 'Cancel'),
  );
  if (!confirmed || !context.mounted) return false;
  final messenger = ScaffoldMessenger.of(context);
  try {
    await ref.read(habitsRepositoryProvider).remove(habit.id);
    return true;
  } catch (error) {
    showHabitError(messenger, errorMessage(error));
    return false;
  }
}
