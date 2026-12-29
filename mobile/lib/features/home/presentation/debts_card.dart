import '../../../core/localization/naseh_localizations.dart';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../debts/presentation/debt_style.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../../core/localization/app_language.dart';

/// What the user is owed and owes, shown on the home screen.
class DebtsCard extends StatelessWidget {
  const DebtsCard({super.key, required this.debts, required this.currency});

  final DebtsOverview debts;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      onTap: () => context.push('/debts'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: NasehText('الديون', style: NasehType.h3)),
              if (debts.overdueCount > 0)
                StatusPill(
                  label: tr(
                    'متأخر ${debtCount(debts.overdueCount)}',
                    'Overdue: ${debtCount(debts.overdueCount)}',
                  ),
                  color: context.tone(NasehColors.danger500),
                  background: context.tone(NasehColors.danger50),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _Side(
                  label: 'ليك',
                  value: debts.lent,
                  currency: currency,
                  color: context.tone(NasehColors.brand600),
                ),
              ),
              Expanded(
                child: _Side(
                  label: 'عليك',
                  value: debts.borrowed,
                  currency: currency,
                  color: context.tone(NasehColors.danger500),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Side extends StatelessWidget {
  const _Side({
    required this.label,
    required this.value,
    required this.currency,
    required this.color,
  });

  final String label;
  final int value;
  final String currency;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        NasehText(
          label,
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: MoneyText(
            value,
            currency: currency,
            style: NasehType.numberM,
            color: color,
          ),
        ),
      ],
    );
  }
}
