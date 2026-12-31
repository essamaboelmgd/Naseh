import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/due_label.dart';
import 'recurring_style.dart';
import '../../../core/localization/app_language.dart';

/// One bill, subscription or installment in a list.
class RecurringTile extends StatelessWidget {
  const RecurringTile({super.key, required this.item, this.now});

  final Recurring item;

  /// Which day counts as today.
  final DateTime? now;

  String get _subtitle {
    final day = item.frequency == RecurringFrequency.weekly
        ? weekdayNames[item.nextDueDate.weekday - 1]
        : tr('يوم ${item.nextDueDate.day}', 'day ${item.nextDueDate.day}');
    final lead =
        installmentProgressText(item) ??
        (item.kind == RecurringKind.subscription
            ? recurringKindLabels[item.kind]!
            : frequencyAdjectives[item.frequency]!);
    return '$lead · $day';
  }

  @override
  Widget build(BuildContext context) {
    final category = item.category;
    return InkWell(
      onTap: () => context.push('/recurring/${item.id}'),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: LayoutBuilder(
          builder: (context, constraints) => Row(
            spacing: 12,
            children: [
              if (category != null)
                IconBadge.category(category)
              else
                recurringBadge(item.kind),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 1,
                  children: [
                    Text(
                      item.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NasehType.bodyStrong,
                    ),
                    Text(
                      _subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ],
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: constraints.maxWidth / 2),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerEnd,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    spacing: 4,
                    children: [
                      MoneyText(item.amount, currency: item.currency),
                      _DuePill(item: item, today: now ?? DateTime.now()),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DuePill extends StatelessWidget {
  const _DuePill({required this.item, required this.today});

  final Recurring item;
  final DateTime today;

  /// Nothing more to pay until next month or later.
  bool get _paid {
    final last = item.lastOccurrence;
    return last != null &&
        last.status != OccurrenceStatus.skipped &&
        item.status == RecurringStatus.upcoming &&
        last.dueDate.year == today.year &&
        last.dueDate.month == today.month;
  }

  @override
  Widget build(BuildContext context) {
    final (label, color, background) = _paid
        ? (
            'اتدفع',
            context.tone(NasehColors.brand600),
            context.tone(NasehColors.brand50),
          )
        : (
            item.finished ? tr('خلص', 'Finished') : dueLabel(item.daysUntilDue),
            recurringColor(item.status),
            recurringTint(item.status),
          );
    return StatusPill(
      label: label,
      color: color,
      background: background,
      trailingIcon: _paid ? Lucide.check : null,
    );
  }
}
