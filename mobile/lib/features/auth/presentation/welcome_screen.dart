import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Column(
        children: [
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topRight,
                  end: Alignment.bottomLeft,
                  colors: NasehColors.gradientBrandDeep,
                ),
                borderRadius: BorderRadius.vertical(
                  bottom: Radius.circular(NasehRadius.lg),
                ),
              ),
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Logo(color: Colors.white),
                      const Spacer(),
                      const _SmsPreview(),
                      const SizedBox(height: 28),
                      Text(
                        'مصاريفك بتتسجل لوحدها،\nوانت مطمّن.',
                        style: NasehTextStyles.h1.copyWith(
                          color: Colors.white,
                          fontSize: 26,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'ناصح بيقرا رسايل البنك، يسجّل ويصنّف، ويقولك كل يوم تقدر تصرف كام لحد المرتب.',
                        style: NasehTextStyles.body.copyWith(
                          color: Colors.white.withValues(alpha: 0.88),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
              child: Column(
                children: [
                  NasehButton(
                    label: 'يلا نبدأ',
                    onPressed: () => context.push('/phone'),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'عمرنا ما هنطلب منك باسورد البنك أو رقم الكارت.',
                    textAlign: TextAlign.center,
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SmsPreview extends StatelessWidget {
  const _SmsPreview();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(NasehRadius.md),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: NasehColors.info50,
              borderRadius: BorderRadius.circular(NasehRadius.sm),
            ),
            child: const LucideIcon(
              Lucide.sms,
              size: 18,
              color: NasehColors.info500,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'CIB · SMS',
                    style: NasehTextStyles.micro.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Card 7713 charged EGP 185.00 at TALABAT',
                    style: NasehTextStyles.captionMedium,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
