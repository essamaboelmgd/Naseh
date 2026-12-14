import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/auth/application/session_controller.dart';
import '../network/api_exception.dart';
import '../theme/tokens.g.dart';
import '../widgets/logo.dart';
import '../widgets/naseh_button.dart';

/// Shown while the stored session is restored, or when the server can't be reached.
class SplashScreen extends ConsumerWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              const LogoMark(size: 72),
              const Spacer(),
              if (session.hasError && !session.isLoading) ...[
                Text(
                  errorMessage(session.error!),
                  textAlign: TextAlign.center,
                  style: NasehTextStyles.body.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
                const SizedBox(height: 16),
                NasehButton(
                  label: 'جرّب تاني',
                  onPressed: () => ref.read(sessionProvider.notifier).retry(),
                ),
              ] else
                const SizedBox.square(
                  dimension: 28,
                  child: CircularProgressIndicator(strokeWidth: 2.5),
                ),
              const SizedBox(height: 32),
            ],
          ),
        ),
      ),
    );
  }
}
