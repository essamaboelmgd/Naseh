import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/theme/tokens.g.dart';
import '../data/finance_models.dart';
import 'finance_style.dart';

/// A number with its currency set smaller beside it.
class MoneyText extends StatelessWidget {
  const MoneyText(
    this.piastres, {
    super.key,
    this.currency = 'EGP',
    this.style = const TextStyle(
      fontSize: 14,
      fontWeight: FontWeight.w600,
      height: 1.5,
    ),
    this.color,
    this.signed = false,
    this.gap,
  });

  final int piastres;
  final String currency;
  final TextStyle style;
  final Color? color;
  final bool signed;

  /// Space between the number and the currency; defaults by size.
  final double? gap;

  @override
  Widget build(BuildContext context) {
    final resolved = color ?? NasehPalette.of(context).ink;
    final toneColor = signed && piastres > 0 && color == null
        ? context.tone(NasehColors.brand600)
        : resolved;
    final large = (style.fontSize ?? 14) >= 28;
    final label = Text(
      signed ? formatSigned(piastres) : formatAmount(piastres),
      // Figma reads a signed amount right to left: the sign sits on the far
      // side of the number from the currency.
      textDirection: signed ? TextDirection.rtl : TextDirection.ltr,
      style: style.copyWith(color: toneColor),
    );
    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        label,
        SizedBox(width: gap ?? (large ? 8 : 4)),
        Text(
          currencyLabel(currency),
          style: (large ? NasehType.h3 : style).copyWith(
            color: large && color == null
                ? NasehPalette.of(context).muted
                : toneColor,
          ),
        ),
      ],
    );
  }
}

class IconBadge extends StatelessWidget {
  const IconBadge({
    super.key,
    required this.icon,
    required this.tone,
    this.size = 40,
  });

  factory IconBadge.category(
    CategoryRef category, {
    Key? key,
    double size = 40,
  }) => IconBadge(
    key: key,
    icon: categoryIcon(category.icon),
    tone: category.tone,
    size: size,
  );

  final LucideIconData icon;
  final String tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = toneColors(tone);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: context.tone(colors.background),
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      alignment: Alignment.center,
      child: LucideIcon(
        icon,
        color: context.tone(colors.foreground),
        size: size * 0.5,
      ),
    );
  }
}

IconBadge transactionBadge(Transaction transaction, {double size = 40}) =>
    switch (transaction.type) {
      TransactionType.transfer => IconBadge(
        icon: Lucide.swap,
        tone: 'gray',
        size: size,
      ),
      TransactionType.adjustment => IconBadge(
        icon: Lucide.sliders,
        tone: 'gray',
        size: size,
      ),
      TransactionType.refund => IconBadge(
        icon: Lucide.undo,
        tone: 'green',
        size: size,
      ),
      TransactionType.debtOut => IconBadge(
        icon: Lucide.arrowUp,
        tone: 'orange',
        size: size,
      ),
      TransactionType.debtIn => IconBadge(
        icon: Lucide.arrowDown,
        tone: 'teal',
        size: size,
      ),
      _ =>
        transaction.category == null
            ? IconBadge(icon: Lucide.tag, tone: 'gray', size: size)
            : IconBadge.category(transaction.category!, size: size),
    };

class ShareBar extends StatelessWidget {
  const ShareBar({
    super.key,
    required this.share,
    required this.color,
    this.track,
    this.height = 6,
  });

  /// 0 to 100.
  final double share;
  final Color color;
  final Color? track;
  final double height;

  @override
  Widget build(BuildContext context) {
    final fraction = share <= 0 ? 0.0 : (share.clamp(2, 100)) / 100;
    return ClipRRect(
      borderRadius: BorderRadius.circular(NasehRadius.pill),
      child: Stack(
        children: [
          Container(
            height: height,
            color: track ?? NasehPalette.of(context).soft,
          ),
          FractionallySizedBox(
            widthFactor: fraction,
            alignment: AlignmentDirectional.centerStart,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: context.tone(color),
                borderRadius: BorderRadius.circular(NasehRadius.pill),
              ),
              child: SizedBox(height: height),
            ),
          ),
        ],
      ),
    );
  }
}

/// Loading and error states shared by the screens that fetch.
class AsyncBody extends StatelessWidget {
  const AsyncBody({super.key, required this.error, this.onRetry});

  /// Null while loading.
  final String? error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    if (error == null) {
      return const Padding(
        padding: EdgeInsets.all(48),
        child: Center(
          child: SizedBox.square(
            dimension: 28,
            child: CircularProgressIndicator(strokeWidth: 3),
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Column(
        children: [
          Container(
            width: 56,
            height: 56,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: context.tone(NasehColors.danger50),
              shape: BoxShape.circle,
            ),
            child: LucideIcon(
              Lucide.alert,
              size: 26,
              color: context.tone(NasehColors.danger500),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            error!,
            textAlign: TextAlign.center,
            style: NasehType.body.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          if (onRetry != null) ...[
            const SizedBox(height: 16),
            NasehButton(
              label: 'جرّب تاني',
              variant: NasehButtonVariant.secondary,
              size: NasehButtonSize.medium,
              expand: false,
              onPressed: onRetry,
            ),
          ],
        ],
      ),
    );
  }
}
