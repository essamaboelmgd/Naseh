import '../../../../core/localization/naseh_localizations.dart';

import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/brand_gradient.dart';
import '../../../../core/widgets/status_pill.dart';

/// The green panel behind each slide's picture. The pictures are fixed
/// illustrations of the product, so their numbers are not account data.
class IllustrationPanel extends StatelessWidget {
  const IllustrationPanel({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return BrandGradientBox(
      angle: 123.13,
      radius: BorderRadius.circular(32),
      padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 28),
      child: SizedBox(
        width: double.infinity,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var i = 0; i < children.length; i++) ...[
              if (i > 0) const SizedBox(height: 12),
              children[i],
            ],
          ],
        ),
      ),
    );
  }
}

class _WhiteCard extends StatelessWidget {
  const _WhiteCard({
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.radius = 18,
    this.bordered = false,
  });

  final Widget child;
  final EdgeInsets padding;
  final double radius;
  final bool bordered;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(radius),
        border: bordered ? Border.all(color: NasehColors.lineDefault) : null,
      ),
      child: child,
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({
    required this.icon,
    required this.background,
    required this.color,
    this.size = 40,
  });

  final LucideIconData icon;
  final Color background;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      alignment: Alignment.center,
      child: LucideIcon(icon, size: size / 2, color: color),
    );
  }
}

class _Bar extends StatelessWidget {
  const _Bar({
    required this.height,
    required this.fraction,
    required this.color,
  });

  final double height;
  final double fraction;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: NasehColors.bgSoft,
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      alignment: AlignmentDirectional.centerStart,
      child: FractionallySizedBox(
        widthFactor: fraction,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(NasehRadius.pill),
          ),
          child: SizedBox(height: height),
        ),
      ),
    );
  }
}

/// A bank message turning into a logged expense.
class AutoRecordIllustration extends StatelessWidget {
  const AutoRecordIllustration({super.key});

  @override
  Widget build(BuildContext context) {
    return IllustrationPanel(
      children: [
        _WhiteCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 161,
                child: Row(
                  children: [
                    const _Tile(
                      icon: Lucide.sms,
                      background: NasehColors.info50,
                      color: NasehColors.info500,
                      size: 28,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: NasehText(
                        'رسالة من CIB · دلوقتي',
                        style: NasehType.captionMedium.copyWith(
                          color: NasehColors.ink600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 6),
              NasehText(
                'تم خصم 185.00 EGP من بطاقتك المنتهية بـ 4821 لدى TALABAT',
                style: NasehType.caption.copyWith(color: NasehColors.ink900),
              ),
            ],
          ),
        ),
        Center(
          child: Container(
            width: 40,
            height: 40,
            decoration: const BoxDecoration(
              color: Colors.black,
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: const LucideIcon(
              Lucide.arrowDown,
              size: 20,
              color: NasehColors.brand400,
            ),
          ),
        ),
        _WhiteCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                const _Tile(
                  icon: Lucide.food,
                  background: NasehColors.orange50,
                  color: NasehExtraColors.food,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      NasehText(
                        'طلبات',
                        style: NasehType.bodyStrong.copyWith(
                          color: NasehColors.ink900,
                        ),
                      ),
                      const SizedBox(height: 2),
                      NasehText(
                        'أكل · CIB · اتسجلت لوحدها',
                        style: NasehType.caption.copyWith(
                          color: NasehColors.ink600,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                NasehText(
                  '− 185 ج.م',
                  style: NasehType.bodyStrong.copyWith(
                    color: NasehColors.ink900,
                  ),
                ),
              ],
            ),
          ),
        ),
        SizedBox(
          height: 48,
          // The toast is a little wider than the panel, as in the frame.
          child: OverflowBox(
            minWidth: 0,
            maxWidth: 340,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: NasehColors.ink900,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const LucideIcon(
                    Lucide.check,
                    size: 20,
                    color: NasehColors.brand400,
                  ),
                  const SizedBox(width: 10),
                  NasehText(
                    'اتسجلت من غير ما تكتب حاجة',
                    style: NasehType.bodyStrong.copyWith(color: Colors.white),
                  ),
                  const SizedBox(width: 10),
                  NasehText(
                    'تراجع',
                    style: NasehType.captionMedium.copyWith(
                      color: NasehColors.brand400,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// The «تقدر تصرف النهارده» card above two budgets.
class SafeToSpendIllustration extends StatelessWidget {
  const SafeToSpendIllustration({super.key});

  @override
  Widget build(BuildContext context) {
    return IllustrationPanel(
      children: [
        _WhiteCard(
          padding: const EdgeInsets.all(16),
          radius: 20,
          bordered: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: NasehText(
                      'تقدر تصرف النهارده',
                      style: NasehType.captionMedium.copyWith(
                        color: NasehColors.ink600,
                      ),
                    ),
                  ),
                  const StatusPill(
                    label: 'خطة ديسمبر',
                    color: NasehColors.brand600,
                    background: NasehColors.brand50,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('420', style: NasehType.numberL),
                  const SizedBox(width: 6),
                  NasehText(
                    'ج.م',
                    style: NasehType.captionMedium.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                  const Spacer(),
                  NasehText(
                    'من 600',
                    style: NasehType.captionMedium.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const _Bar(
                height: 8,
                fraction: 217 / 264,
                color: NasehColors.brand500,
              ),
            ],
          ),
        ),
        const _WhiteCard(
          padding: EdgeInsets.all(16),
          child: Column(
            children: [
              _BudgetRow(
                name: 'أكل وطلبات',
                value: '2,050 / 2,500',
                icon: Lucide.food,
                tint: NasehColors.orange50,
                color: NasehExtraColors.food,
                bar: NasehColors.warning500,
                fraction: 1,
              ),
              SizedBox(height: 12),
              _BudgetRow(
                name: 'ترفيه',
                value: '380 / 850',
                icon: Lucide.game,
                tint: NasehExtraColors.funSoft,
                color: NasehExtraColors.fun,
                bar: NasehColors.brand500,
                fraction: 130.5 / 214,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _BudgetRow extends StatelessWidget {
  const _BudgetRow({
    required this.name,
    required this.value,
    required this.icon,
    required this.tint,
    required this.color,
    required this.bar,
    required this.fraction,
  });

  final String name;
  final String value;
  final LucideIconData icon;
  final Color tint;
  final Color color;
  final Color bar;
  final double fraction;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        _Tile(icon: icon, background: tint, color: color),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      name,
                      style: NasehType.bodyStrong.copyWith(
                        color: NasehColors.ink900,
                      ),
                    ),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      value,
                      style: NasehType.captionMedium.copyWith(
                        color: NasehColors.ink600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              _Bar(height: 6, fraction: fraction, color: bar),
            ],
          ),
        ),
      ],
    );
  }
}

/// A typed expense answered by the advisor, with the message bar below.
class TalkIllustration extends StatelessWidget {
  const TalkIllustration({super.key});

  @override
  Widget build(BuildContext context) {
    return IllustrationPanel(
      children: [
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: NasehColors.ink900,
              borderRadius: BorderRadius.circular(18),
            ),
            child: NasehText(
              'صرفت 350 بنزين من الكاش',
              style: NasehType.bodyStrong.copyWith(color: Colors.white),
            ),
          ),
        ),
        _WhiteCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const _Tile(
                    icon: Lucide.spark,
                    background: NasehColors.brand500,
                    color: Colors.white,
                    size: 26,
                  ),
                  const SizedBox(width: 8),
                  NasehText(
                    'ناصح',
                    style: NasehType.bodyStrong.copyWith(
                      color: NasehColors.ink900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              NasehText(
                'تمام، سجلت 350 ج.م بنزين من نقدي. فاضلك في ميزانية المواصلات 650 ج.م.',
                style: NasehType.body.copyWith(color: NasehColors.ink900),
              ),
              const SizedBox(height: 8),
              const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _ChatChip(label: 'تراجع', icon: Lucide.swap),
                  SizedBox(width: 6),
                  _ChatChip(label: 'غيّر الفئة', icon: Lucide.tag),
                ],
              ),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(NasehRadius.pill),
          ),
          child: Row(
            children: [
              Expanded(
                child: NasehText(
                  'اكتب أو اتكلم بالمصري…',
                  style: NasehType.body.copyWith(color: NasehColors.ink400),
                ),
              ),
              const SizedBox(width: 10),
              Container(
                width: 40,
                height: 40,
                decoration: const BoxDecoration(
                  color: NasehColors.brand500,
                  shape: BoxShape.circle,
                ),
                alignment: Alignment.center,
                child: const LucideIcon(
                  Lucide.mic,
                  size: 20,
                  color: Colors.white,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ChatChip extends StatelessWidget {
  const _ChatChip({required this.label, required this.icon});

  final String label;
  final LucideIconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: NasehColors.bgSoft,
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          LucideIcon(icon, size: 16, color: NasehColors.ink900),
          const SizedBox(width: 6),
          NasehText(
            label,
            style: NasehType.captionMedium.copyWith(color: NasehColors.ink900),
          ),
        ],
      ),
    );
  }
}
