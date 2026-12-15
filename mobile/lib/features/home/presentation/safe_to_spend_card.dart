import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../soon/coming_soon_screen.dart';

/// Holds the place of the daily figure until the server can work it out.
class SafeToSpendCard extends StatelessWidget {
  const SafeToSpendCard({super.key});

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      onTap: () => context.push(SoonFeature.safeToSpend.location),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'تقدر تصرف النهارده',
                  style: NasehType.captionMedium.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
              ),
              const StatusPill(
                label: 'قريبًا',
                color: NasehColors.brand600,
                background: NasehColors.brand50,
              ),
            ],
          ),
          Text(
            'رقم يومي من دخلك ومدفوعاتك الجاية.',
            style: NasehType.body.copyWith(color: NasehColors.ink400),
          ),
          const ShareBar(share: 0, color: NasehColors.brand500, height: 8),
        ],
      ),
    );
  }
}
