import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/format/money.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/naseh_button.dart';
import 'setup_widgets.dart';
import '../../../../core/localization/app_language.dart';

const lastDayOfMonth = 31;
const _days = [1, 5, 10, 15, 20, 25, 27, lastDayOfMonth];

/// A8: which day the salary lands, since the user's month starts there.
class SalaryStep extends StatelessWidget {
  const SalaryStep({
    super.key,
    required this.salaryDay,
    required this.onPick,
    required this.onNext,
    required this.onBack,
  });

  final int? salaryDay;
  final ValueChanged<int> onPick;
  final VoidCallback onNext;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final day = salaryDay;
    return SetupStepPage(
      step: 1,
      title: 'مرتبك بينزل يوم كام؟',
      subtitle: 'ناصح بيبدأ شهرك المالي من يوم القبض، مش من أول الشهر.',
      onBack: onBack,
      content: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          NasehText(
            'بتقبض يوم كام؟',
            style: NasehType.captionMedium.copyWith(
              color: NasehPalette.of(context).ink,
            ),
          ),
          const SizedBox(height: 16),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Wrap(
              alignment: WrapAlignment.end,
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final value in _days)
                  _DayChip(
                    day: value,
                    selected: value == day,
                    onTap: () => onPick(value),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () async {
              final picked = await showSalaryDayDialog(context, day);
              if (picked != null && context.mounted) onPick(picked);
            },
            child: const NasehText('اكتب يوم تاني'),
          ),
          if (day != null) ...[
            const SizedBox(height: 16),
            _MonthNote(day: day),
          ],
        ],
      ),
      actions: [
        NasehButton(
          label: 'التالي',
          icon: forwardChevron(context),
          onPressed: onNext,
        ),
      ],
    );
  }
}

class _DayChip extends StatelessWidget {
  const _DayChip({
    required this.day,
    required this.selected,
    required this.onTap,
  });

  final int day;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final last = day == lastDayOfMonth;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected
            ? NasehPalette.of(context).ink
            : NasehPalette.of(context).surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.field),
          side: selected
              ? BorderSide.none
              : BorderSide(color: NasehPalette.of(context).line),
        ),
        child: InkWell(
          onTap: onTap,
          customBorder: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NasehShape.field),
          ),
          child: SizedBox(
            width: last ? 104 : 48,
            height: 44,
            child: Center(
              child: NasehText(
                last ? tr('آخر يوم', 'Last day') : '$day',
                style: NasehType.bodyStrong.copyWith(
                  color: selected
                      ? NasehPalette.of(context).onInk
                      : NasehPalette.of(context).ink,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _MonthNote extends StatelessWidget {
  const _MonthNote({required this.day});

  final int day;

  @override
  Widget build(BuildContext context) {
    final start = day == lastDayOfMonth
        ? tr('آخر يوم في الشهر', 'Last day of the month')
        : tr('يوم $day', 'day $day');
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.brand50),
        borderRadius: BorderRadius.circular(NasehShape.tile),
      ),
      child: Row(
        children: [
          LucideIcon(
            Lucide.calendar,
            size: 20,
            color: context.tone(NasehColors.brand600),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              tr(
                'شهرك المالي بيبدأ $start من كل شهر',
                'Your financial month starts on $start of every month',
              ),
              style: NasehType.bodyStrong.copyWith(
                color: context.tone(NasehColors.brand600),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

Future<int?> showSalaryDayDialog(BuildContext context, int? current) =>
    showDialog<int>(
      context: context,
      builder: (context) => _SalaryDayDialog(current: current),
    );

class _SalaryDayDialog extends StatefulWidget {
  const _SalaryDayDialog({this.current});
  final int? current;

  @override
  State<_SalaryDayDialog> createState() => _SalaryDayDialogState();
}

class _SalaryDayDialogState extends State<_SalaryDayDialog> {
  late String _text = widget.current?.toString() ?? '';

  @override
  Widget build(BuildContext context) {
    final day = int.tryParse(normalizeNumberText(_text));
    final valid = day != null && day >= 1 && day <= 31;
    return AlertDialog(
      title: const SizedBox(
        width: double.infinity,
        child: NasehText('يوم القبض', textAlign: TextAlign.center),
      ),
      content: TextFormField(
        initialValue: _text,
        autofocus: true,
        keyboardType: TextInputType.number,
        inputFormatters: [LengthLimitingTextInputFormatter(2)],
        onChanged: (value) => setState(() => _text = value),
        decoration: const InputDecoration(hintText: '1–31'),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const NasehText('إلغاء'),
        ),
        TextButton(
          onPressed: valid ? () => Navigator.pop(context, day) : null,
          child: const NasehText('حفظ'),
        ),
      ],
    );
  }
}
