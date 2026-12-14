import 'package:intl/intl.dart' show NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';

final _count = NumberFormat.decimalPattern('ar_EG');

class TopCategories extends StatelessWidget {
  const TopCategories({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final entries = dashboard.topCategories;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('صرفت على إيه', style: NasehTextStyles.h3),
            Text(
              'أكبر الفئات الشهر ده',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
            const SizedBox(height: 16),
            if (entries.isEmpty)
              Text(
                'لما تسجّل مصروفات هتظهر هنا مقسمة على الفئات.',
                style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
              )
            else
              for (final entry in entries)
                _CategoryRow(entry: entry, currency: dashboard.currency),
          ],
        ),
      ),
    );
  }
}

class _CategoryRow extends StatelessWidget {
  const _CategoryRow({required this.entry, required this.currency});

  final CategoryShare entry;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final category = entry.category;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        children: [
          IconBadge.category(category, size: 36),
          const SizedBox(width: 12),
          Expanded(
            child: Semantics(
              label: '${category.name} ${_count.format(entry.share.round())}٪',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          category.name,
                          overflow: TextOverflow.ellipsis,
                          style: NasehTextStyles.bodyStrong,
                        ),
                      ),
                      MoneyText(entry.total, currency: currency),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ShareBar(
                    share: entry.share,
                    color: toneColors(category.tone).foreground,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
