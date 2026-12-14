import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import '../../recurring/presentation/recurring_tile.dart';

/// The next payments to make, shown on the home screen.
class UpcomingCard extends StatelessWidget {
  const UpcomingCard({super.key, required this.items});

  final List<Recurring> items;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('مدفوعات جاية', style: NasehTextStyles.h3),
                ),
                TextButton(
                  onPressed: () => context.go('/planning'),
                  child: const Text('الكل'),
                ),
              ],
            ),
            for (final item in items) RecurringTile(item: item),
          ],
        ),
      ),
    );
  }
}
