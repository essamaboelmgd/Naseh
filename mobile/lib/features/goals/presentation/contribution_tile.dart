import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'goal_style.dart';
import '../../../core/localization/app_language.dart';

/// One deposit or withdrawal, in the layout of a transaction row.
class ContributionTile extends StatelessWidget {
  const ContributionTile({
    super.key,
    required this.contribution,
    this.title,
    this.onTap,
    this.onEdit,
    this.onDelete,
  });

  final GoalContribution contribution;

  /// Replaces the note as the first line, e.g. with the goal's name.
  final String? title;
  final VoidCallback? onTap;

  /// Shows a button that corrects this movement.
  final VoidCallback? onEdit;

  /// Shows a button that removes this movement.
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final deposit = contribution.isDeposit;
    final note = contribution.note;
    final first =
        title ??
        (note != null && note.isNotEmpty
            ? note
            : deposit
            ? tr('إيداع', 'Deposit')
            : tr('سحب', 'Withdraw'));
    final account = contribution.account;
    final subtitle = joinDetails([
      if (title != null) ?(note != null && note.isNotEmpty ? note : null),
      if (account != null)
        '${deposit ? tr('من', 'From') : tr('إلى', 'To')} ${account.name}',
      // Day and month wrap together.
      dayMonth(contribution.occurredAt).replaceAll(' ', '\u00a0'),
    ]);
    final row = InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          spacing: 12,
          children: [
            IconBadge(
              icon: deposit ? Lucide.arrowUp : Lucide.arrowDown,
              tone: deposit ? 'green' : 'orange',
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 2,
                children: [
                  Text(
                    first,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.bodyStrong,
                  ),
                  Text(
                    subtitle,
                    // The two buttons leave one line too short for the date.
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            MoneyText(
              deposit ? contribution.amount : -contribution.amount,
              signed: true,
              color: NasehPalette.of(context).muted,
              style: NasehType.bodyStrong,
            ),
          ],
        ),
      ),
    );
    final name =
        '${deposit ? tr('إيداع', 'deposit') : tr('سحب', 'withdrawal')} ${formatAmount(contribution.amount)} · ${dayMonth(contribution.occurredAt)}';
    return RowWithActions(
      actions: [
        if (onEdit != null)
          RowAction(
            icon: Lucide.edit,
            label: '${tr('عدّل', 'Edit')} $name',
            onPressed: onEdit,
          ),
        if (onDelete != null)
          RowAction(
            icon: Lucide.trash,
            label: '${tr('امسح', 'Delete')} $name',
            onPressed: onDelete,
          ),
      ],
      child: row,
    );
  }
}
