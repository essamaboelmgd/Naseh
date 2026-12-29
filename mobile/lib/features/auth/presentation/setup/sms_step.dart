import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/brand_gradient.dart';
import '../../../../core/widgets/naseh_button.dart';
import 'setup_widgets.dart';
import '../../../../core/localization/app_language.dart';

/// A10: explains optional bank-message capture before device permissions.
class SmsStep extends StatelessWidget {
  const SmsStep({
    super.key,
    required this.onAllow,
    required this.onSkip,
    required this.onBack,
    this.autoRecord,
  });

  /// The auto-record consent toggle, shown under the example.
  final Widget? autoRecord;
  final VoidCallback onAllow;
  final VoidCallback onSkip;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    return SetupStepPage(
      step: 3,
      title: 'راجع رسائل البنك بسهولة',
      subtitle: autoRecord == null
          ? tr(
              'بعد الإعداد، افتح رسايل البنوك وكشف الحساب من الإعدادات. على أندرويد اختار المرسل واسمح بالفحص، وعلى آيفون استخدم Shortcut أو المشاركة.',
              'After setup, open Bank messages and statements in Settings. On Android choose a sender and allow scanning. On iPhone use Shortcuts or sharing.',
            )
          : tr(
              'شغّل التسجيل التلقائي وضيف بنكك، وناصح يسجّل عملياتك من رسايله. وتقدر تغيّر ده بعدين من الإعدادات.',
              'Turn on automatic recording and add your bank. Naseh records transactions from its messages. You can change this later in Settings.',
            ),
      onBack: onBack,
      scrollContent: true,
      content: ListView(
        padding: EdgeInsets.zero,
        children: [
          const _Demo(),
          if (autoRecord case final toggle?) ...[
            const SizedBox(height: 16),
            toggle,
          ],
          const SizedBox(height: 16),
          const _Promise(
            icon: Lucide.shield,
            text: 'الفحص لاسم المرسل اللي انت بتختاره',
          ),
          const SizedBox(height: 10),
          const _Promise(
            icon: Lucide.lock,
            text: 'بنطلب موافقتك قبل تشغيل قراءة رسايل البنك',
          ),
          const SizedBox(height: 10),
          const _Promise(
            icon: Lucide.repeat,
            text: 'تقدر توقف الميزة دي في أي وقت',
          ),
        ],
      ),
      actions: [
        NasehButton(
          label: 'كمّل الإعداد',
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
                    color: NasehColors.ink900,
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
                    color: NasehColors.brand50,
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
                            color: NasehColors.ink900,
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
                    color: NasehColors.ink900,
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
          child: NasehText(
            text,
            style: NasehType.body.copyWith(color: NasehPalette.of(context).ink),
          ),
        ),
      ],
    );
  }
}
