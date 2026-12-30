import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/detail_row.dart';
import '../../finance/data/wealth_models.dart';
import 'holding_form_sheet.dart' show payoutLabels;
import 'wealth_style.dart';
import 'wealth_widgets.dart';
import 'yield_facts.dart';

class HoldingFigures extends StatelessWidget {
  const HoldingFigures({super.key, required this.holding});

  final Holding holding;

  @override
  Widget build(BuildContext context) {
    final profit = holding.profit;
    final cost = holding.costBasis;
    return RowsPanel(
      children: [
        DetailRow(
          icon: Lucide.coin,
          label: 'قيمته دلوقتي',
          value: formatMoney(holding.value),
        ),
        if (cost != null)
          DetailRow(
            icon: Lucide.cash,
            label: 'اتدفع فيه',
            value: formatMoney(cost),
          ),
        if (profit != null)
          DetailRow(
            icon: Lucide.trend,
            label: profit < 0 ? 'الخسارة' : 'الربح',
            value:
                '${tr('${formatSigned(profit)} ج.م', '${formatSigned(profit)} EGP')}'
                '${holding.profitBp == null ? '' : ' (${signedBp(holding.profitBp!)})'}',
            valueColor: profit < 0
                ? context.tone(NasehColors.danger500)
                : context.tone(NasehColors.brand600),
          ),
        if (holding.realizedProfit != 0)
          DetailRow(
            icon: Lucide.check,
            label: holding.realizedProfit < 0
                ? 'خسارة اتحققت من البيع'
                : 'ربح اتحقق من البيع',
            value: tr(
              '${formatSigned(holding.realizedProfit)} ج.م',
              '${formatSigned(holding.realizedProfit)} EGP',
            ),
            valueColor: holding.realizedProfit < 0
                ? context.tone(NasehColors.danger500)
                : context.tone(NasehColors.brand600),
          ),
        if (priceNote(holding) != null)
          DetailRow(
            icon: Lucide.clock,
            label: 'السعر',
            value: priceNote(holding)!,
            valueColor: context.tone(NasehColors.warning700),
          ),
      ],
    );
  }
}

class CertificateFacts extends StatelessWidget {
  const CertificateFacts({super.key, required this.holding});

  final Holding holding;

  @override
  Widget build(BuildContext context) {
    final certificate = holding.certificate!;
    final frequency = certificate.payoutFrequency;
    final payout = certificate.payoutAmount;
    final next = certificate.nextPayoutDate;
    return RowsPanel(
      children: [
        DetailRow(
          icon: Lucide.pie,
          label: 'العائد السنوي',
          value: '${formatBp(certificate.annualRateBp)}%',
        ),
        DetailRow(
          icon: Lucide.calendar,
          label: 'بتستحق',
          value: formatDate(certificate.endDate),
        ),
        if (frequency != null)
          DetailRow(
            icon: Lucide.repeat,
            label: 'العائد بيتصرف',
            value: nasehTranslate(context, payoutLabels[frequency]!),
          ),
        YieldHandlingRow(holding: holding),
        if (payout != null)
          DetailRow(
            icon: Lucide.cash,
            label: 'كل دفعة',
            value: formatMoney(payout),
          ),
        if (next != null)
          DetailRow(
            icon: Lucide.clock,
            label: 'الدفعة الجاية',
            value: formatDate(next),
          ),
        DetailRow(
          icon: Lucide.trend,
          label: 'عائد اتجمّع لحد دلوقتي',
          value: formatMoney(certificate.accruedInterest),
        ),
      ],
    );
  }
}
