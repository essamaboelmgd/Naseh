import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';

class TopCategories extends StatelessWidget {
  const TopCategories({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final entries = dashboard.topCategories;
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          NasehText('صرفت على إيه', style: NasehType.h3),
          NasehText(
            'أكبر الفئات الشهر ده',
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          const SizedBox(height: 16),
          if (entries.isEmpty)
            NasehText(
              'لما تسجّل مصروفات هتظهر هنا مقسمة على الفئات.',
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            )
          else
            for (final entry in entries)
              _CategoryRow(entry: entry, currency: dashboard.currency),
        ],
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
          IconBadge.category(category),
          const SizedBox(width: 12),
          Expanded(
            child: Semantics(
              label: '${category.name} ${formatCount(entry.share.round())}%',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          category.name,
                          overflow: TextOverflow.ellipsis,
                          style: NasehType.bodyStrong,
                        ),
                      ),
                      MoneyText(entry.total, currency: currency),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ShareBar(
                    share: entry.share,
                    color: context.tone(toneColors(category.tone).foreground),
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
