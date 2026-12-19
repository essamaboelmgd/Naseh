import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../soon/coming_soon_screen.dart';
import '../data/onboarding_store.dart';
import 'onboarding/onboarding_screen.dart';

/// The first screen of a signed-out user: the intro slides once, then sign-in.
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final seen = ref.watch(onboardingSeenProvider);
    if (!seen.hasValue) return const Scaffold();
    if (seen.requireValue) return const LoginScreen();
    return OnboardingScreen(onDone: () => markOnboardingSeen(ref));
  }
}

/// A5: the sign-in choices. Only the phone number works for now.
class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 34),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const _Hero(),
              const Spacer(),
              NasehButton(
                label: 'كمّل برقم الموبايل',
                icon: Lucide.phone,
                onPressed: () => context.push('/phone'),
              ),
              const SizedBox(height: 14),
              NasehButton(
                label: 'كمّل بـ Google',
                icon: Lucide.globe,
                variant: NasehButtonVariant.secondary,
                onPressed: () => SoonFeature.socialSignIn.open(context),
              ),
              const SizedBox(height: 14),
              NasehButton(
                label: 'كمّل بالإيميل',
                icon: Lucide.mail,
                variant: NasehButtonVariant.soft,
                onPressed: () => SoonFeature.socialSignIn.open(context),
              ),
              const SizedBox(height: 14),
              NasehText(
                'لما تكمّل انت موافق على شروط الاستخدام وسياسة الخصوصية. بياناتك متشفرة ومش بنبيعها لحد.',
                textAlign: TextAlign.center,
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero();

  @override
  Widget build(BuildContext context) {
    return BrandGradientBox(
      angle: 136.43,
      radius: BorderRadius.circular(32),
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
      child: SizedBox(
        width: double.infinity,
        child: Column(
          children: [
            const LogoMark(size: 80, onBrand: true),
            const SizedBox(height: 14),
            NasehText(
              'أهلاً بيك في ناصح',
              style: NasehType.h1.copyWith(color: Colors.white),
            ),
            const SizedBox(height: 14),
            NasehText(
              'مستشارك المالي اللي بيتكلم مصري. سجل دخولك وابدأ في دقيقة.',
              textAlign: TextAlign.center,
              style: NasehType.body.copyWith(color: Colors.white),
            ),
          ],
        ),
      ),
    );
  }
}
