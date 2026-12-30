import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../data/habits_repository.dart';
import 'habit_text.dart';
import 'habit_widgets.dart';

class HabitSummaryCard extends StatelessWidget {
  const HabitSummaryCard({super.key, required this.data});

  final HabitMonth data;

  @override
  Widget build(BuildContext context) {
    final month = monthName(data.month);
    return BrandGradientBox(
      angle: 149,
      radius: BorderRadius.circular(NasehShape.sheet),
      padding: const EdgeInsets.all(14),
      child: Column(
        spacing: 10,
        children: [
          MergeSemantics(
            child: Row(
              spacing: 14,
              children: [
                HabitRing(
                  percent: data.todaySummary.percent,
                  size: 80,
                  stroke: 8,
                  color: Colors.white,
                  child: Text(
                    percentText(data.todaySummary.percent),
                    style: NasehType.h3.copyWith(color: Colors.white),
                  ),
                ),
                Expanded(
                  child: Text(
                    todayText(data.todaySummary),
                    style: NasehType.h2.copyWith(color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 8,
              children: [
                Expanded(
                  flex: 7,
                  child: _Figure(
                    label: tr('إنجاز $month', '$month progress'),
                    value: percentText(data.summary.percent),
                    note: comparisonText(
                      data.summary.percent,
                      data.previousPercent,
                    ),
                  ),
                ),
                Expanded(
                  flex: 3,
                  child: _Figure(
                    label: tr('الأيام الكاملة', 'Perfect days'),
                    value: '${data.perfectDays}',
                    note: perfectDaysNote(data.perfectDays),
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

class _Figure extends StatelessWidget {
  const _Figure({required this.label, required this.value, required this.note});

  final String label;
  final String value;
  final String note;

  @override
  Widget build(BuildContext context) {
    TextStyle white(TextStyle style) => style.copyWith(color: Colors.white);
    return MergeSemantics(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(
          color: const Color(0x26FFFFFF),
          borderRadius: BorderRadius.circular(NasehShape.field),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: white(NasehType.micro)),
            Text(value, style: white(NasehType.numberM)),
            Text(note, style: white(NasehType.micro)),
          ],
        ),
      ),
    );
  }
}
