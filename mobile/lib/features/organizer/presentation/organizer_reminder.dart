import '../../../core/localization/naseh_localizations.dart';

import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/theme/naseh_palette.dart';
import '../data/organizer_repository.dart';
import '../../../core/localization/app_language.dart';

class ReminderChoice {
  const ReminderChoice(this.time);
  final DateTime? time;
}

Future<ReminderChoice?> chooseOrganizerReminder(
  BuildContext context,
  OrganizerItem item,
  DateTime Function() clock,
) => showDialog<ReminderChoice>(
  context: context,
  builder: (_) => _ReminderDialog(item: item, clock: clock),
);

class _ReminderDialog extends StatefulWidget {
  const _ReminderDialog({required this.item, required this.clock});
  final OrganizerItem item;
  final DateTime Function() clock;

  @override
  State<_ReminderDialog> createState() => _ReminderDialogState();
}

class _ReminderDialogState extends State<_ReminderDialog> {
  late DateTime _selected;
  String? _error;

  DateTime get _due => widget.item.dueAt!;

  @override
  void initState() {
    super.initState();
    final now = widget.clock();
    final saved = widget.item.remindAt;
    final suggested = _due.subtract(const Duration(hours: 1));
    _selected = saved != null && saved.isAfter(now) && !saved.isAfter(_due)
        ? saved
        : suggested.isAfter(now)
        ? suggested
        : _due;
  }

  Future<void> _pickDate() async {
    final now = widget.clock();
    if (!_due.isAfter(now)) {
      setState(
        () => _error = tr(
          'ميعاد الموعد فات.',
          'The appointment time has passed.',
        ),
      );
      return;
    }
    final first = DateTime(now.year, now.month, now.day);
    final last = DateTime(_due.year, _due.month, _due.day);
    final selectedDay = DateTime(
      _selected.year,
      _selected.month,
      _selected.day,
    );
    final date = await showDatePicker(
      context: context,
      initialDate: selectedDay.isBefore(first)
          ? first
          : selectedDay.isAfter(last)
          ? last
          : selectedDay,
      firstDate: first,
      lastDate: last,
      currentDate: now,
    );
    if (!mounted || date == null) return;
    setState(() {
      _selected = DateTime(
        date.year,
        date.month,
        date.day,
        _selected.hour,
        _selected.minute,
      );
      _error = null;
    });
  }

  Future<void> _pickTime() async {
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(_selected),
    );
    if (!mounted || time == null) return;
    setState(() {
      _selected = DateTime(
        _selected.year,
        _selected.month,
        _selected.day,
        time.hour,
        time.minute,
      );
      _error = null;
    });
  }

  void _save() {
    if (!_selected.isAfter(widget.clock()) || _selected.isAfter(_due)) {
      setState(
        () => _error = tr(
          'اختار وقت في المستقبل قبل الميعاد أو وقت الميعاد نفسه.',
          'Choose a future time no later than the appointment.',
        ),
      );
      return;
    }
    Navigator.of(context).pop(ReminderChoice(_selected));
  }

  @override
  Widget build(BuildContext context) {
    final canSet = _due.isAfter(widget.clock());
    return AlertDialog(
      title: const NasehText('فكّرني بالموعد'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            canSet
                ? tr(
                    'اختار وقت للتذكير قبل الميعاد أو وقت الميعاد نفسه.',
                    'Choose a reminder time no later than the appointment.',
                  )
                : tr(
                    'ميعاد الموعد فات، ومفيش وقت متاح لتذكير جديد.',
                    'The appointment time has passed, so there is no time for a new reminder.',
                  ),
          ),
          if (canSet) ...[
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: _pickDate,
              child: Text(formatDate(_selected)),
            ),
            OutlinedButton(
              onPressed: _pickTime,
              child: Text(formatTime(_selected)),
            ),
          ],
          if (_error != null)
            Text(
              _error!,
              style: TextStyle(color: context.tone(NasehColors.danger600)),
            ),
        ],
      ),
      actions: [
        if (widget.item.remindAt != null)
          TextButton(
            onPressed: () =>
                Navigator.of(context).pop(const ReminderChoice(null)),
            child: const NasehText('شيل التذكير'),
          ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const NasehText('إلغاء'),
        ),
        if (canSet)
          TextButton(onPressed: _save, child: const NasehText('احفظ التذكير')),
      ],
    );
  }
}
