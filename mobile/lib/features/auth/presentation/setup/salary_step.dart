import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/naseh_button.dart';
import 'setup_widgets.dart';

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
            style: NasehType.captionMedium.copyWith(color: NasehColors.ink900),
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
          if (day != null) ...[
            const SizedBox(height: 16),
            _MonthNote(day: day),
          ],
        ],
      ),
      actions: [
        NasehButton(
          label: 'التالي',
          icon: Lucide.chevronLeft,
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
        color: selected ? NasehColors.ink900 : NasehPalette.of(context).surface,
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
              child: Text(
                last ? 'آخر يوم' : '$day',
                style: NasehType.bodyStrong.copyWith(
                  color: selected ? Colors.white : NasehPalette.of(context).ink,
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
    final start = day == lastDayOfMonth ? 'آخر يوم في الشهر' : 'يوم $day';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NasehColors.brand50,
        borderRadius: BorderRadius.circular(NasehShape.tile),
      ),
      child: Row(
        children: [
          const LucideIcon(
            Lucide.calendar,
            size: 20,
            color: NasehColors.brand600,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'شهرك المالي بيبدأ $start من كل شهر',
              style: NasehType.bodyStrong.copyWith(color: NasehColors.brand600),
            ),
          ),
        ],
      ),
    );
  }
}
