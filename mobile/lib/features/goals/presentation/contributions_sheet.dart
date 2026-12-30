import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/goal_models.dart';
import 'contribution_tile.dart';

/// What the user chose to do with one movement.
typedef ContributionChoice = ({GoalContribution entry, bool edit});

/// Every deposit and withdrawal on a goal. Completes with the one the user
/// picked, so the caller can offer to correct or remove it.
Future<ContributionChoice?> showContributionsSheet(
  BuildContext context,
  List<GoalContribution> entries,
) => showModalBottomSheet<ContributionChoice>(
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
                        onDelete: () => Navigator.pop<ContributionChoice>(
                          context,
                          (entry: entry, edit: false),
                        ),
                        onEdit: () => Navigator.pop<ContributionChoice>(
                          context,
                          (entry: entry, edit: true),
                        ),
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
