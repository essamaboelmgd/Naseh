import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import 'daily_flow_card.dart';
import 'flow_colors.dart';

/// This month's net, income and spending, then the day-by-day chart. Colour
/// never carries the meaning alone: every figure has an arrow beside its label.
class FlowSummary extends StatelessWidget {
  const FlowSummary({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final colors = FlowColors.of(context);
    final net = dashboard.netTotal;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        _Stat(
          currency: dashboard.currency,
          key: const ValueKey('net-card'),
          label: 'صافي الشهر ده',
          icon: net < 0 ? Lucide.arrowDown : Lucide.arrowUp,
          color: colors.net(net),
          amount: net,
          signed: true,
        ),
        Row(
          spacing: 12,
          children: [
            Expanded(
              child: _Stat(
                currency: dashboard.currency,
                key: const ValueKey('income-card'),
                label: 'الدخل',
                icon: Lucide.arrowDown,
                color: colors.income,
                amount: dashboard.income.total,
              ),
            ),
            Expanded(
              child: _Stat(
                currency: dashboard.currency,
                key: const ValueKey('spending-card'),
                label: 'الصرف',
                icon: Lucide.arrowUp,
                color: colors.spending,
                amount: dashboard.spending.total,
              ),
            ),
          ],
        ),
        DailyFlowCard(dashboard: dashboard),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({
    super.key,
    required this.currency,
    required this.label,
    required this.icon,
    required this.color,
    required this.amount,
    this.signed = false,
  });

  final String label;
  final LucideIconData icon;
  final Color color;
  final int amount;
  final bool signed;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 6,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 4,
            children: [
              LucideIcon(icon, size: 14, color: color),
              NasehText(
                label,
                style: NasehType.captionMedium.copyWith(color: color),
              ),
            ],
          ),
          FlowMoney(
            piastres: amount,
            currency: currency,
            signed: signed,
            style: NasehType.h2.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}
