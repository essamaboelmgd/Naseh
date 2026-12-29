import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../finance/data/wealth_models.dart';
import '../../wealth/presentation/alert_sheet.dart';
import '../../wealth/presentation/wealth_style.dart';
import '../../wealth/presentation/wealth_widgets.dart';

const _goldGradient = [Color(0xFFFFD976), Color(0xFFF2B632)];
const _pillFill = Color(0x14000000);

/// The amber card: value of the gold today, its week and its weight.
class GoldHero extends StatelessWidget {
  const GoldHero({super.key, required this.gold});

  final GoldOverview gold;

  @override
  Widget build(BuildContext context) {
    final week = gold.weekChangeBp;
    return BrandGradientBox(
      angle: 149.6,
      colors: _goldGradient,
      radius: BorderRadius.circular(24),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Text(
            gold.hasPrice
                ? tr('قيمة دهبك النهارده', 'Your gold value today')
                : tr('قيمة دهبك', 'Gold value'),
            style: NasehType.body.copyWith(color: NasehColors.ink900),
          ),
          Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            spacing: 6,
            children: [
              Text(
                formatAmount(gold.value),
                textDirection: TextDirection.ltr,
                style: NasehType.numberXl.copyWith(color: NasehColors.ink900),
              ),
              NasehText(
                'ج.م',
                style: NasehType.captionMedium.copyWith(
                  color: NasehColors.ink600,
                ),
              ),
            ],
          ),
          Row(
            spacing: 6,
            children: [
              _Pill(child: Text(gramsText(gold.totalGrams), style: _pillText)),
              if (week != null)
                _Pill(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    spacing: 4,
                    children: [
                      if (week != 0)
                        LucideIcon(
                          week > 0 ? Lucide.arrowUp : Lucide.arrowDown,
                          size: 14,
                          color: NasehColors.ink900,
                        ),
                      Text(
                        tr(
                          '${signedBp(week)} الأسبوع ده',
                          '${signedBp(week)} this week',
                        ),
                        textDirection: TextDirection.ltr,
                        style: _pillText,
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

final _pillText = NasehType.captionMedium.copyWith(color: NasehColors.ink900);

class _Pill extends StatelessWidget {
  const _Pill({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: _pillFill,
      borderRadius: BorderRadius.circular(NasehRadius.pill),
    ),
    child: child,
  );
}

/// Today's price per gram of each karat, and the gold pound.
class GoldPricesPanel extends StatelessWidget {
  const GoldPricesPanel({super.key, required this.gold});

  final GoldOverview gold;

  @override
  Widget build(BuildContext context) {
    final pound = gold.pound;
    return RowsPanel(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(0, 12, 0, 6),
          child: Row(
            children: [
              Expanded(
                child: NasehText(
                  'سعر الجرام النهارده',
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              Text(
                gold.hasPrice ? updatedAt(gold.asOf) : '',
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).subtle,
                ),
              ),
            ],
          ),
        ),
        if (!gold.hasPrice)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: NasehText(
              'لسه مفيش سعر للدهب، فالقيمة بسعر الشراء.',
              style: NasehType.caption.copyWith(
                color: context.tone(NasehColors.warning700),
              ),
            ),
          )
        else if (gold.stale)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: NasehText(
              'السعر قديم، هيتحدّث أول ما يتسجل سعر جديد.',
              style: NasehType.caption.copyWith(
                color: context.tone(NasehColors.warning700),
              ),
            ),
          ),
        for (final karat in gold.karats)
          _PriceRow(
            title: karatName(karat.karat),
            holds: gramsText(karat.grams),
            price: karat.pricePerGram,
            change: karat.dayChange,
          ),
        if (pound.pricePerPound != null)
          _PriceRow(
            title: 'جنيه دهب',
            holds: tr(
              '${plainQuantity(pound.pieces)} جنيه',
              '${plainQuantity(pound.pieces)} pounds',
            ),
            price: pound.pricePerPound,
            change: pound.dayChange,
          ),
        if (gold.hasPrice)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: PriceSourceNote.gold(),
          ),
      ],
    );
  }
}

class _PriceRow extends StatelessWidget {
  const _PriceRow({
    required this.title,
    required this.holds,
    required this.price,
    required this.change,
  });

  final String title;
  final String holds;
  final int? price;
  final Change? change;

  @override
  Widget build(BuildContext context) {
    final move = change?.amount;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        spacing: 12,
        children: [
          AssetBadge(assetStyle(AssetClass.gold)),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 1,
              children: [
                NasehText(title, style: NasehType.bodyStrong),
                Text(
                  tr('معاك $holds', 'You have $holds'),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: 1,
            children: [
              Text(
                price == null
                    ? '—'
                    : tr(
                        '${formatAmount(price!)} ج.م',
                        '${formatAmount(price!)} EGP',
                      ),
                textDirection: TextDirection.ltr,
                style: NasehType.bodyStrong,
              ),
              if (move != null && move != 0)
                Text(
                  '${move > 0 ? '+' : '−'} ${formatAmount(move.abs())} ${tr('النهارده', 'today')}',
                  textDirection: TextDirection.ltr,
                  style: NasehType.captionMedium.copyWith(
                    color: move > 0
                        ? context.tone(NasehColors.brand600)
                        : context.tone(NasehColors.danger500),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The price alerts with a switch each.
class GoldAlertsPanel extends StatelessWidget {
  const GoldAlertsPanel({
    super.key,
    required this.alerts,
    required this.onToggle,
    required this.onEdit,
    required this.onAdd,
  });

  final List<PriceAlert> alerts;
  final void Function(PriceAlert alert, bool enabled) onToggle;
  final ValueChanged<PriceAlert> onEdit;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    if (alerts.isEmpty) {
      return NasehCard(
        radius: 20,
        onTap: onAdd,
        child: Row(
          spacing: 10,
          children: [
            LucideIcon(
              Lucide.bell,
              size: 18,
              color: NasehPalette.of(context).muted,
            ),
            Expanded(
              child: NasehText(
                'نبهني لما سعر الدهب يوصل لرقم معين',
                style: NasehType.body,
              ),
            ),
            LucideIcon(
              Lucide.plus,
              size: 18,
              color: context.tone(NasehColors.brand600),
            ),
          ],
        ),
      );
    }
    return RowsPanel(
      children: [
        for (final alert in alerts)
          _AlertRow(alert: alert, onToggle: onToggle, onEdit: onEdit),
      ],
    );
  }
}

class _AlertRow extends StatelessWidget {
  const _AlertRow({
    required this.alert,
    required this.onToggle,
    required this.onEdit,
  });

  final PriceAlert alert;
  final void Function(PriceAlert alert, bool enabled) onToggle;
  final ValueChanged<PriceAlert> onEdit;

  @override
  Widget build(BuildContext context) {
    final triggered = alert.status == AlertStatus.triggered;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 13),
      child: Row(
        spacing: 10,
        children: [
          LucideIcon(
            alert.direction == AlertDirection.below
                ? Lucide.bell
                : Lucide.trend,
            size: 18,
            color: NasehPalette.of(context).muted,
          ),
          Expanded(
            child: InkWell(
              onTap: () => onEdit(alert),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(alertSentence(alert), style: NasehType.body),
                  if (triggered)
                    NasehText(
                      'السعر وصل للرقم ده، شغّل التنبيه تاني لو عايزه.',
                      style: NasehType.caption.copyWith(
                        color: context.tone(NasehColors.warning700),
                      ),
                    ),
                ],
              ),
            ),
          ),
          NasehToggle(
            value: alert.status == AlertStatus.active,
            onChanged: (value) => onToggle(alert, value),
          ),
        ],
      ),
    );
  }
}
