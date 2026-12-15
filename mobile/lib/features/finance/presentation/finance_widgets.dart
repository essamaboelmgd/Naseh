import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';
import '../data/finance_models.dart';
import 'finance_style.dart';

/// A number with its currency set smaller beside it.
class MoneyText extends StatelessWidget {
  const MoneyText(
    this.piastres, {
    super.key,
    this.currency = 'EGP',
    this.style = NasehTextStyles.bodyStrong,
    this.color,
    this.signed = false,
  });

  final int piastres;
  final String currency;
  final TextStyle style;
  final Color? color;
  final bool signed;

  @override
  Widget build(BuildContext context) {
    final resolved = color ?? NasehColors.ink900;
    final toneColor = signed && piastres > 0 ? NasehColors.brand600 : resolved;
    final label = Text(
      signed ? formatSigned(piastres) : formatAmount(piastres),
      textDirection: TextDirection.ltr,
      style: style.copyWith(color: toneColor),
    );
    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        label,
        const SizedBox(width: 4),
        Text(
          currencyLabel(currency),
          style: NasehTextStyles.micro.copyWith(
            color: toneColor.withValues(alpha: 0.7),
            fontSize: math.min(16, math.max(11, (style.fontSize ?? 14) * 0.45)),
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
    this.size = 44,
  });

  factory IconBadge.category(
    CategoryRef category, {
    Key? key,
    double size = 44,
  }) => IconBadge(
    key: key,
    icon: categoryIcon(category.icon),
    tone: category.tone,
    size: size,
  );

  final IconData icon;
  final String tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = toneColors(tone);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: colors.background,
        borderRadius: BorderRadius.circular(size * 0.32),
      ),
      child: Icon(icon, color: colors.foreground, size: size * 0.5),
    );
  }
}

IconBadge transactionBadge(Transaction transaction, {double size = 44}) =>
    switch (transaction.type) {
      TransactionType.transfer => IconBadge(
        icon: Icons.swap_horiz,
        tone: 'blue',
        size: size,
      ),
      TransactionType.adjustment => IconBadge(
        icon: Icons.tune,
        tone: 'gray',
        size: size,
      ),
      TransactionType.refund => IconBadge(
        icon: Icons.undo,
        tone: 'green',
        size: size,
      ),
      TransactionType.debtOut => IconBadge(
        icon: Icons.north_east,
        tone: 'orange',
        size: size,
      ),
      TransactionType.debtIn => IconBadge(
        icon: Icons.south_west,
        tone: 'teal',
        size: size,
      ),
      _ =>
        transaction.category == null
            ? IconBadge(icon: Icons.more_horiz, tone: 'gray', size: size)
            : IconBadge.category(transaction.category!, size: size),
    };

class ShareBar extends StatelessWidget {
  const ShareBar({
    super.key,
    required this.share,
    required this.color,
    this.track = NasehColors.bgSoft,
  });

  /// 0 to 100.
  final double share;
  final Color color;
  final Color track;

  @override
  Widget build(BuildContext context) {
    final fraction = (share.clamp(2, 100)) / 100;
    return ClipRRect(
      borderRadius: BorderRadius.circular(NasehRadius.pill),
      child: Stack(
        children: [
          Container(height: 6, color: track),
          FractionallySizedBox(
            widthFactor: fraction,
            alignment: AlignmentDirectional.centerStart,
            child: Container(height: 6, color: color),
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
        child: Center(child: CircularProgressIndicator()),
      );
    }
    return Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        children: [
          Text(
            error!,
            textAlign: TextAlign.center,
            style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
          ),
          if (onRetry != null) ...[
            const SizedBox(height: 12),
            TextButton(onPressed: onRetry, child: const Text('جرّب تاني')),
          ],
        ],
      ),
    );
  }
}
