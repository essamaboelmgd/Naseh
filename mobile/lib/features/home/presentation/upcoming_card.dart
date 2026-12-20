import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/planning_models.dart';
import '../../recurring/presentation/recurring_tile.dart';

/// The next payments to make, shown on the home screen.
class UpcomingCard extends StatelessWidget {
  const UpcomingCard({super.key, required this.items});

  final List<Recurring> items;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SectionHeader(
            title: 'مدفوعات جاية',
            action: 'الكل',
            onTap: () => context.push('/planning/obligations'),
          ),
          const SizedBox(height: 6),
          for (final item in items) RecurringTile(item: item),
        ],
      ),
    );
  }
}
