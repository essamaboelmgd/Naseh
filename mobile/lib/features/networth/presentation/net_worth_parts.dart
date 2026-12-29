import '../../../core/format/format.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../wealth/presentation/wealth_style.dart';
import '../../wealth/presentation/wealth_widgets.dart';
import 'net_worth_sheets.dart';
import '../../../core/localization/app_language.dart';

/// "في 3 شهور": the stretch of time the change is measured over.
String rangePhrase(NetWorthRange range) => switch (range) {
  NetWorthRange.month => tr('في شهر', 'in one month'),
  NetWorthRange.quarter => tr('في 3 شهور', 'in 3 months'),
  NetWorthRange.half => tr('في 6 شهور', 'in 6 months'),
  NetWorthRange.year => tr('في سنة', 'in one year'),
  NetWorthRange.all => tr('من أول ما بدأت', 'Since you started'),
};

/// "1,200 $ و 300 €" for the balances kept in other currencies.
String otherCurrenciesText(List<CurrencyTotal> totals) => totals
    .map(
      (total) =>
          '${formatAmount(total.total)} ${currencyLabel(total.currency)}',
    )
    .join(tr(' و ', ' and '));

/// The bars of the design: one row per asset class with its share.
class AssetsPanel extends StatelessWidget {
  const AssetsPanel({super.key, required this.allocation});

  final List<AllocationSlice> allocation;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      child: Column(
        spacing: 14,
        children: [for (final slice in allocation) AssetRow(slice: slice)],
      ),
    );
  }
}

class AssetRow extends StatelessWidget {
  const AssetRow({super.key, required this.slice});

  final AllocationSlice slice;

  @override
  Widget build(BuildContext context) {
    final style = assetStyle(slice.assetClass);
    final grams = slice.grams;
    final title = slice.assetClass == AssetClass.gold && grams != null
        ? joinDetails([nasehTranslate(context, style.label), gramsText(grams)])
        : style.label;
    return InkWell(
      onTap: () => openAssetClass(context, slice.assetClass),
      borderRadius: BorderRadius.circular(NasehShape.field),
      child: Column(
        spacing: 6,
        children: [
          Row(
            spacing: 10,
            children: [
              AssetBadge(style),
              Expanded(child: NasehText(title, style: NasehType.bodyStrong)),
              Text(
                formatAmount(slice.total),
                textDirection: TextDirection.ltr,
                style: NasehType.bodyStrong,
              ),
            ],
          ),
          ShareBar(
            key: ValueKey('share-${slice.assetClass.api}'),
            share: slice.shareBp / 100,
            color: assetBarColor(slice.assetClass),
          ),
        ],
      ),
    );
  }
}

/// Where tapping a class of assets leads.
void openAssetClass(BuildContext context, AssetClass assetClass) {
  switch (assetClass) {
    case AssetClass.gold:
      context.push('/gold');
    case AssetClass.cashBank:
      context.push('/accounts');
    case AssetClass.certificate:
    case AssetClass.stock:
    case AssetClass.crypto:
      context.push('/planning/investments');
    case AssetClass.realEstate:
    case AssetClass.other:
      showManualAssetsSheet(context);
    case AssetClass.receivable:
      context.push('/debts');
  }
}

/// The red bar with everything the user owes.
class LiabilitiesBar extends StatelessWidget {
  const LiabilitiesBar({super.key, required this.total, required this.onTap});

  final int total;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.tone(NasehColors.danger50),
      borderRadius: BorderRadius.circular(NasehRadius.md),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(NasehRadius.md),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            spacing: 12,
            children: [
              LucideIcon(
                Lucide.card,
                size: 20,
                color: context.tone(NasehColors.danger500),
              ),
              Expanded(
                child: NasehText(
                  'التزامات وديون عليك',
                  style: NasehType.bodyStrong,
                ),
              ),
              Text(
                '− ${formatAmount(total)}',
                textDirection: TextDirection.ltr,
                style: NasehType.bodyStrong.copyWith(
                  color: context.tone(NasehColors.danger500),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A quiet line of explanation under the panels.
class WealthNote extends StatelessWidget {
  const WealthNote({super.key, required this.icon, required this.text});

  final LucideIconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 2),
          child: LucideIcon(
            icon,
            size: 16,
            color: NasehPalette.of(context).subtle,
          ),
        ),
        Expanded(
          child: NasehText(
            text,
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        ),
      ],
    );
  }
}
