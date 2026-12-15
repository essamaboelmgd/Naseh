import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'goal_style.dart';

/// One deposit or withdrawal, in the layout of a transaction row.
class ContributionTile extends StatelessWidget {
  const ContributionTile({
    super.key,
    required this.contribution,
    this.title,
    this.onTap,
  });

  final GoalContribution contribution;

  /// Replaces the note as the first line, e.g. with the goal's name.
  final String? title;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final deposit = contribution.isDeposit;
    final note = contribution.note;
    final first =
        title ??
        (note != null && note.isNotEmpty
            ? note
            : deposit
            ? 'إيداع'
            : 'سحب');
    final account = contribution.account;
    final subtitle = [
      if (title != null) ?(note != null && note.isNotEmpty ? note : null),
      if (account != null) '${deposit ? 'من' : 'إلى'} ${account.name}',
      dayMonth(contribution.occurredAt),
    ].join(' · ');
    return InkWell(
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
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ),
            MoneyText(
              deposit ? contribution.amount : -contribution.amount,
              signed: true,
              color: NasehColors.ink600,
              style: NasehType.bodyStrong,
            ),
          ],
        ),
      ),
    );
  }
}
