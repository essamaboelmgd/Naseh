import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../recurring/application/due_label.dart';

/// What can be spent today without touching the rest of the plan, as the
/// server works it out.
class SafeToSpendCard extends StatelessWidget {
  const SafeToSpendCard({super.key, required this.safe});

  final SafeToSpend safe;

  @override
  Widget build(BuildContext context) {
    final (label, color, tint) = switch (safe.status) {
      SafeToSpendStatus.ok => (
        'ماشي كويس',
        context.tone(NasehColors.brand600),
        context.tone(NasehColors.brand50),
      ),
      SafeToSpendStatus.todayUsed => (
        'خلّصت حصة النهارده',
        context.tone(NasehColors.warning700),
        context.tone(NasehColors.warning50),
      ),
      SafeToSpendStatus.over => (
        'عديت الخطة',
        context.tone(NasehColors.danger500),
        context.tone(NasehColors.danger50),
      ),
      SafeToSpendStatus.noIncome => (
        'محتاج دخلك',
        NasehPalette.of(context).muted,
        NasehPalette.of(context).soft,
      ),
    };
    return NasehCard(
      onTap: () => context.push('/planning/plan'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            children: [
              Expanded(
                child: NasehText(
                  'تقدر تصرف النهارده',
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              StatusPill(label: label, color: color, background: tint),
            ],
          ),
          if (safe.status == SafeToSpendStatus.noIncome)
            NasehText(
              'سجّل مرتبك أو حدّد دخلك المتوقع علشان نحسبلك رقم يومي.',
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            )
          else ...[
            MoneyText(
              safe.availableToday,
              currency: safe.currency,
              style: NasehType.numberL,
            ),
            ShareBar(
              key: const ValueKey('safe-bar'),
              share: safe.dailyAllowance == 0
                  ? 0
                  : safe.availableToday * 100 / safe.dailyAllowance,
              color: color,
              height: 8,
            ),
            Text(
              safe.status == SafeToSpendStatus.over
                  ? tr(
                      'صرفت ${formatMoney(safe.inputs.overspent, currency: safe.currency)} '
                          'زيادة عن خطة الشهر.',
                      'You spent ${formatMoney(safe.inputs.overspent, currency: safe.currency)} '
                          'over this month’s budget.',
                    )
                  : tr(
                      'من ${formatWholeMoney(safe.dailyAllowance, currency: safe.currency)} '
                          'النهارده · فاضل ${dayCount(safe.daysLeft)} على المرتب',
                      'Of ${formatWholeMoney(safe.dailyAllowance, currency: safe.currency)} '
                          'today · ${dayCount(safe.daysLeft)} until payday',
                    ),
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
