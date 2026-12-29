import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/auth/application/session_controller.dart';
import '../network/api_exception.dart';
import '../theme/app_theme.dart';
import '../theme/system_bars.dart';
import '../theme/tokens.g.dart';
import '../widgets/brand_gradient.dart';
import '../widgets/logo.dart';
import '../widgets/naseh_button.dart';
import '../localization/app_language.dart';
import '../localization/naseh_localizations.dart';

/// Shown while the stored session is restored, or when the server can't be reached.
class SplashScreen extends ConsumerWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    final failed = session.hasError && !session.isLoading;
    return AnnotatedRegion(
      value: systemBars(context, onBrand: true),
      child: Scaffold(
        body: BrandGradientBox(
          angle: 109.11,
          child: SafeArea(
            child: Column(
              children: [
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const LogoMark(size: 112, onBrand: true),
                        const SizedBox(height: 18),
                        const NasehText(
                          'ناصح',
                          style: TextStyle(
                            fontFamily: NasehFonts.wordmark,
                            fontWeight: FontWeight.w700,
                            fontSize: 44,
                            height: 1.185,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 18),
                        Text(
                          failed
                              ? errorMessage(session.error!)
                              : tr(
                                  'فلوسك بتتسجل لوحدها، وانت مطمن.',
                                  'Your money is tracked automatically, so you can feel at ease.',
                                ),
                          textAlign: TextAlign.center,
                          style: NasehType.body.copyWith(color: Colors.white),
                        ),
                        if (failed) ...[
                          const SizedBox(height: 18),
                          NasehButton(
                            label: 'جرّب تاني',
                            expand: false,
                            onPressed: () =>
                                ref.read(sessionProvider.notifier).retry(),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.only(bottom: 40),
                  child: Text(
                    'naseh',
                    style: NasehType.body.copyWith(
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                      height: 1.2,
                      letterSpacing: 2.6,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
