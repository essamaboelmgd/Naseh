import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../data/habits_repository.dart';
import 'habit_fields.dart';
import 'habit_text.dart';

/// Completes with true when a habit was saved.
Future<bool?> showHabitForm(
  BuildContext context, {
  required String today,
  Habit? editing,
}) => showModalBottomSheet<bool>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => HabitForm(today: today, editing: editing),
);

class HabitForm extends ConsumerStatefulWidget {
  const HabitForm({super.key, required this.today, this.editing});

  /// The server's day, the latest a habit may start on.
  final String today;
  final Habit? editing;

  @override
  ConsumerState<HabitForm> createState() => _HabitFormState();
}

class _HabitFormState extends ConsumerState<HabitForm> {
  late final _title = TextEditingController(text: widget.editing?.title);
  late String _icon = widget.editing?.icon ?? 'STAR';
  late Set<int> _days = {...widget.editing?.weekdays ?? everyDay};
  late String _startsOn = widget.editing?.startsOn ?? widget.today;
  late bool _custom = _days.length < everyDay.length;
  String? _titleError;
  String? _daysError;
  String? _startError;
  String? _error;
  bool _saving = false;

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  Future<void> _pickStart() async {
    final today = keyDate(widget.today);
    final first = DateTime(today.year - 2, today.month, today.day);
    final start = keyDate(_startsOn);
    final picked = await showDatePicker(
      context: context,
      initialDate: start.isBefore(first) ? first : start,
      firstDate: first,
      lastDate: today,
    );
    if (!mounted || picked == null) return;
    setState(() {
      _startsOn = dayKey(picked);
      _startError = null;
    });
  }

  Future<void> _save() async {
    if (_saving) return;
    final title = _title.text.trim();
    final days = _days.toList()..sort();
    setState(() {
      _titleError = title.length < 2
          ? tr(
              'اكتب اسم من حرفين على الأقل.',
              'Enter a name of at least 2 characters.',
            )
          : null;
      _daysError = days.isEmpty
          ? tr('اختار يوم واحد على الأقل.', 'Choose at least one day.')
          : null;
      _startError = _error = null;
    });
    if (_titleError != null || _daysError != null) return;

    final habit = widget.editing;
    final body = <String, Object?>{
      if (title != habit?.title) 'title': title,
      if (_icon != habit?.icon) 'icon': _icon,
      if (days.join() != habit?.weekdays.join()) 'weekdays': days,
      if (_startsOn != habit?.startsOn) 'startsOn': _startsOn,
    };
    if (body.isEmpty) return Navigator.of(context).pop();
    setState(() => _saving = true);
    try {
      final repository = ref.read(habitsRepositoryProvider);
      if (habit == null) {
        await repository.add(body);
      } else {
        await repository.edit(habit.id, body);
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        if (error is ApiException && error.details['field'] == 'startsOn') {
          _startError = tr(
            'اختار يوم في آخر سنتين لحد النهارده.',
            'Choose a day within the last two years, up to today.',
          );
        } else if (error is ApiException && error.code == 'CONFLICT') {
          _error = tr(
            'وصلت لأقصى عدد: 50 عادة.',
            'You have reached the limit of 50 habits.',
          );
        } else {
          _error = errorMessage(error);
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final editing = widget.editing != null;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SheetHeader(
              title: editing
                  ? tr('تعديل العادة', 'Edit habit')
                  : tr('عادة جديدة', 'New habit'),
              onClose: () => Navigator.of(context).pop(),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FieldLabel(tr('اسم العادة', 'Habit name')),
                  TextField(
                    controller: _title,
                    maxLength: 60,
                    decoration: InputDecoration(
                      errorText: _titleError,
                      counterText: '',
                    ),
                  ),
                  const SizedBox(height: 8),
                  FieldLabel(tr('الأيقونة', 'Icon')),
                  HabitIconPicker(
                    selected: _icon,
                    onSelected: (icon) => setState(() => _icon = icon),
                  ),
                  const SizedBox(height: 16),
                  FieldLabel(tr('أيام العادة', 'Habit days')),
                  NasehSegments<bool>(
                    options: {
                      false: tr('كل يوم', 'Every day'),
                      true: tr('أيام معينة', 'Chosen days'),
                    },
                    selected: _custom,
                    enabled: !_saving,
                    onSelected: (custom) => setState(() {
                      _custom = custom;
                      if (!custom) _days = {...everyDay};
                    }),
                  ),
                  if (_custom) ...[
                    const SizedBox(height: 10),
                    HabitWeekdayPicker(
                      selected: _days,
                      onChanged: (days) => setState(() => _days = days),
                    ),
                  ],
                  ErrorText(_daysError),
                  const SizedBox(height: 16),
                  FieldLabel(tr('بدأت من يوم', 'Start day')),
                  HabitDateField(
                    value: fullDay(_startsOn),
                    onTap: _saving ? null : _pickStart,
                  ),
                  ErrorText(_startError),
                  ErrorText(_error),
                  const SizedBox(height: 24),
                  SubmitButton(
                    label: editing ? tr('احفظ', 'Save') : tr('ضيف', 'Add'),
                    loading: _saving,
                    onPressed: _save,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
