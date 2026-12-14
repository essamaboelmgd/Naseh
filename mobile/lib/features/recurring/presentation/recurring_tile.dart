import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'recurring_style.dart';

/// One bill, subscription or installment in a list.
class RecurringTile extends StatelessWidget {
  const RecurringTile({super.key, required this.item});

  final Recurring item;

  String get _subtitle => [
    recurringKindLabels[item.kind]!,
    ?installmentProgressText(item),
    ?item.account?.name,
  ].join(' · ');

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => context.push('/recurring/${item.id}'),
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
        child: Row(
          children: [
            recurringBadge(item.kind),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehTextStyles.bodyStrong,
                  ),
                  Text(
                    _subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                MoneyText(item.amount, currency: item.currency),
                Text(
                  recurringDueText(item),
                  style: NasehTextStyles.captionMedium.copyWith(
                    color: recurringColor(item.status),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
