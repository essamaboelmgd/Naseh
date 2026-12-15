import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../debts/presentation/debt_style.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';

/// What the user is owed and owes, shown on the home screen.
class DebtsCard extends StatelessWidget {
  const DebtsCard({super.key, required this.debts, required this.currency});

  final DebtsOverview debts;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        onTap: () => context.go('/planning?tab=debts'),
        borderRadius: BorderRadius.circular(NasehRadius.md),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text('الديون', style: NasehTextStyles.h3),
                  ),
                  if (debts.overdueCount > 0)
                    _OverduePill(count: debts.overdueCount),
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
                      color: NasehColors.brand600,
                    ),
                  ),
                  Expanded(
                    child: _Side(
                      label: 'عليك',
                      value: debts.borrowed,
                      currency: currency,
                      color: NasehColors.danger500,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OverduePill extends StatelessWidget {
  const _OverduePill({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: NasehColors.danger50,
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Text(
        'متأخر ${debtCount(count)}',
        style: NasehTextStyles.micro.copyWith(color: NasehColors.danger500),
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
        Text(
          label,
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: MoneyText(
            value,
            currency: currency,
            style: NasehTextStyles.numberM,
            color: color,
          ),
        ),
      ],
    );
  }
}
