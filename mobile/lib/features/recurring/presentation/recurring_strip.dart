import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/chrome_text_scale.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import 'recurring_style.dart';
import '../../../core/localization/app_language.dart';

const _days = 7;

/// The week ahead, with a dot on each day something is due.
class RecurringStrip extends StatelessWidget {
  const RecurringStrip({super.key, required this.today, required this.items});

  final DateTime today;
  final List<Recurring> items;

  bool _isDue(DateTime day) => items.any(
    (item) => !item.finished && DateUtils.isSameDay(item.nextDueDate, day),
  );

  @override
  Widget build(BuildContext context) {
    return Row(
      spacing: 8,
      children: [
        for (var offset = 0; offset < _days; offset++)
          Expanded(child: ChromeTextScale(child: _day(context, offset))),
      ],
    );
  }

  Widget _day(BuildContext context, int offset) {
    final day = DateTime(today.year, today.month, today.day + offset);
    final current = offset == 0;
    final due = _isDue(day);
    return Container(
      // The border takes the eighth point of padding.
      padding: EdgeInsets.symmetric(vertical: current ? 8 : 7),
      decoration: BoxDecoration(
        color: current
            ? NasehPalette.of(context).ink
            : NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(NasehShape.field),
        border: current
            ? null
            : Border.all(color: NasehPalette.of(context).line),
      ),
      child: Column(
        spacing: 2,
        children: [
          Text(
            shortWeekdayName(day),
            style: NasehType.micro.copyWith(
              color: current
                  ? NasehPalette.of(context).onInk
                  : NasehPalette.of(context).muted,
            ),
          ),
          Text(
            '${day.day}',
            style: NasehType.h3.copyWith(
              color: current
                  ? NasehPalette.of(context).onInk
                  : NasehPalette.of(context).ink,
            ),
          ),
          Semantics(
            label: due ? tr('عليك دفعة', 'Payment due') : null,
            child: Container(
              width: 5,
              height: 5,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: due ? NasehColors.warning500 : Colors.transparent,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
