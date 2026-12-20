import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/onboarding_store.dart';
import '../application/google_proof.dart';
import '../application/session_controller.dart';
import '../../../core/network/api_exception.dart';
import 'credential_screen.dart';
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

/// A5: account sign-in choices.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  bool _busy = false;

  Future<void> _signInGoogle() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final token = await acquireGoogleProof(ref, isActive: () => mounted);
      if (token == null || !mounted) return;
      final session = ref.read(sessionProvider.notifier);
      try {
        await session.googleLogin(token);
      } on ApiException catch (error) {
        if (error.code != 'TOTP_REQUIRED') rethrow;
        if (!mounted) return;
        final code = await showAuthenticatorCode(context);
        if (code != null && mounted) {
          await session.googleLogin(token, totp: code);
        }
      }
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: NasehText(error.message)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 34),
          child: LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight),
                child: IntrinsicHeight(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const _Hero(),
                      const SizedBox(height: 16),
                      const Spacer(),
                      NasehButton(
                        label: 'كمّل برقم الموبايل',
                        icon: Lucide.phone,
                        onPressed: _busy ? null : () => context.push('/phone'),
                      ),
                      const SizedBox(height: 14),
                      NasehButton(
                        label: 'كمّل بـ Google',
                        icon: Lucide.globe,
                        variant: NasehButtonVariant.secondary,
                        loading: _busy,
                        onPressed: _signInGoogle,
                      ),
                      const SizedBox(height: 14),
                      NasehButton(
                        label: 'كمّل بالإيميل',
                        icon: Lucide.mail,
                        variant: NasehButtonVariant.soft,
                        onPressed: _busy ? null : () => context.push('/email'),
                      ),
                      const SizedBox(height: 14),
                      NasehButton(
                        label: 'ادخل بكلمة مرور',
                        variant: NasehButtonVariant.secondary,
                        onPressed: _busy
                            ? null
                            : () => context.push('/password'),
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
            ),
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
