import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/brand_gradient.dart';
import '../../../../core/widgets/naseh_button.dart';
import 'setup_widgets.dart';

/// A10: asks for permission to read bank messages. Capturing them arrives in a
/// later phase, so the button only opens «قريبًا» and the step can be skipped.
class SmsStep extends StatelessWidget {
  const SmsStep({
    super.key,
    required this.onAllow,
    required this.onSkip,
    required this.onBack,
  });

  final VoidCallback onAllow;
  final VoidCallback onSkip;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    return SetupStepPage(
      step: 3,
      title: 'خلي ناصح يسجل لوحده',
      subtitle:
          'على أندرويد ناصح بيقرا رسايل البنوك والمحافظ بس، ويطلّع منها المبلغ والتاجر. على آيفون بنعملها بـ Shortcut.',
      onBack: onBack,
      content: const Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Demo(),
          SizedBox(height: 16),
          _Promise(
            icon: Lucide.shield,
            text: 'بنقرا رسايل البنوك والمحافظ بس، مش رسايلك الشخصية',
          ),
          SizedBox(height: 10),
          _Promise(
            icon: Lucide.lock,
            text: 'الرسايل بتتحلل على موبايلك، ومش بتتبعت لحد',
          ),
          SizedBox(height: 10),
          _Promise(icon: Lucide.repeat, text: 'تقدر توقف الميزة دي في أي وقت'),
        ],
      ),
      actions: [
        NasehButton(
          label: 'اسمح بقراءة رسايل البنوك',
          icon: Lucide.check,
          variant: NasehButtonVariant.brand,
          onPressed: onAllow,
        ),
        const SizedBox(height: 16),
        TextButton(
          onPressed: onSkip,
          style: TextButton.styleFrom(
            padding: EdgeInsets.zero,
            minimumSize: Size.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            foregroundColor: NasehPalette.of(context).muted,
          ),
          child: NasehText('هسجل بإيدي', style: NasehType.bodyStrong),
        ),
      ],
    );
  }
}

class _Demo extends StatelessWidget {
  const _Demo();

  @override
  Widget build(BuildContext context) {
    return BrandGradientBox(
      angle: 144.2,
      radius: BorderRadius.circular(24),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NasehText(
                  'VF-Cash · دلوقتي',
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
                const SizedBox(height: 4),
                NasehText(
                  'تم تحويل 500 جنيه إلى 0101xxxx45. رصيدك 3,150 جنيه.',
                  style: NasehType.caption.copyWith(color: NasehColors.ink900),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: NasehPalette.of(context).soft,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  alignment: Alignment.center,
                  child: const LucideIcon(
                    Lucide.swap,
                    size: 20,
                    color: NasehColors.ink900,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      NasehText(
                        'تحويل لأحمد',
                        style: NasehType.bodyStrong.copyWith(
                          color: NasehColors.ink900,
                        ),
                      ),
                      const SizedBox(height: 2),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: NasehText(
                          'فودافون كاش · اتسجلت لوحدها',
                          style: NasehType.caption.copyWith(
                            color: NasehPalette.of(context).muted,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                NasehText(
                  '− 500 ج.م',
                  style: NasehType.bodyStrong.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Promise extends StatelessWidget {
  const _Promise({required this.icon, required this.text});

  final LucideIconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        LucideIcon(icon, size: 20, color: NasehColors.brand500),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: NasehType.body.copyWith(color: NasehColors.ink900),
          ),
        ),
      ],
    );
  }
}
