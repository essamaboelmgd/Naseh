import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/goal_models.dart';
import 'contribution_tile.dart';

/// Every deposit and withdrawal on a goal. Completes with the one the user
/// tapped, so the caller can offer to remove it.
Future<GoalContribution?> showContributionsSheet(
  BuildContext context,
  List<GoalContribution> entries,
) => showModalBottomSheet<GoalContribution>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => _ContributionsSheet(entries: entries),
);

class _ContributionsSheet extends StatelessWidget {
  const _ContributionsSheet({required this.entries});

  final List<GoalContribution> entries;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SheetHeader(
          title: 'كل الإيداعات',
          subtitle: 'دوس على أي حركة لو عايز تمسحها.',
          onClose: () => Navigator.pop(context),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
            children: [
              NasehCard(
                radius: 20,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 2,
                ),
                child: Column(
                  children: [
                    for (final entry in entries)
                      ContributionTile(
                        contribution: entry,
                        onTap: () => Navigator.pop(context, entry),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
