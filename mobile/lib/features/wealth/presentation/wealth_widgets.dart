import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/wealth_models.dart';
import 'wealth_style.dart';

/// The credit line the free price providers ask for beside their numbers.
class PriceSourceNote extends StatelessWidget {
  const PriceSourceNote.gold({super.key})
    : _label = 'سعر الدولار من exchangerate-api.com';
  const PriceSourceNote.crypto({super.key}) : _label = 'السعر من coingecko.com';

  final String _label;

  @override
  Widget build(BuildContext context) => NasehText(
    _label,
    style: NasehType.micro.copyWith(color: NasehPalette.of(context).muted),
  );
}

/// The 40px rounded square with an asset's icon.
class AssetBadge extends StatelessWidget {
  const AssetBadge(this.style, {super.key, this.size = 40});

  final AssetStyle style;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: context.tone(style.background),
      borderRadius: BorderRadius.circular(size * 0.3),
    ),
    alignment: Alignment.center,
    child: LucideIcon(
      style.icon,
      size: size / 2,
      color: context.tone(style.foreground),
    ),
  );
}

/// A small pill: green for a rise, red for a fall, grey for no move.
class ChangeBadge extends StatelessWidget {
  const ChangeBadge({super.key, required this.bp, this.suffix});

  final int bp;

  /// Words after the percent, such as "سنوي".
  final String? suffix;

  @override
  Widget build(BuildContext context) {
    final (background, color, icon) = switch (bp) {
      > 0 => (
        context.tone(NasehColors.brand50),
        context.tone(NasehColors.brand600),
        Lucide.arrowUp,
      ),
      < 0 => (
        context.tone(NasehColors.danger50),
        context.tone(NasehColors.danger500),
        Lucide.arrowDown,
      ),
      _ => (
        NasehPalette.of(context).soft,
        NasehPalette.of(context).muted,
        null,
      ),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          if (icon != null) LucideIcon(icon, size: 12, color: color),
          Text(
            [signedBp(bp), ?suffix].join(' '),
            textDirection: TextDirection.ltr,
            style: NasehType.micro.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}

/// One holding in a list: icon, name and detail, value and its movement.
class HoldingRow extends StatelessWidget {
  const HoldingRow({super.key, required this.holding, this.onTap});

  final Holding holding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final subtitle = holdingSubtitle(holding);
    final note = priceNote(holding);
    final certificate = holding.certificate;
    final badge = certificate != null
        ? ChangeBadge(
            bp: certificate.annualRateBp,
            suffix: tr('سنوي', 'a year'),
          )
        : holding.dayChangeBp == null
        ? null
        : ChangeBadge(bp: holding.dayChangeBp!);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(NasehShape.tile),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: Row(
          spacing: 12,
          children: [
            AssetBadge(holdingStyle(holding.kind)),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 1,
                children: [
                  Text(
                    holdingTitle(holding),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.bodyStrong,
                  ),
                  if (subtitle.isNotEmpty)
                    NasehText(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  if (note != null)
                    NasehText(
                      note,
                      style: NasehType.caption.copyWith(
                        color: context.tone(NasehColors.warning700),
                      ),
                    ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 3,
              children: [
                Text(
                  formatAmount(holding.value),
                  textDirection: TextDirection.ltr,
                  style: NasehType.bodyStrong,
                ),
                ?badge,
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// A card made of [children], each set apart by the hairline of the design.
class RowsPanel extends StatelessWidget {
  const RowsPanel({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(NasehRadius.md),
        border: Border.all(color: NasehPalette.of(context).line),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 3),
        child: Column(children: children),
      ),
    );
  }
}
