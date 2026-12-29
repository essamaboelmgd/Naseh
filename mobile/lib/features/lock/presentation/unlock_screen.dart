import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/pin_pad.dart';
import '../../auth/application/session_controller.dart';
import '../application/lock_controller.dart';
import '../data/biometrics.dart';
import '../data/pin_store.dart';
import 'pin_setup_screen.dart';
import '../../../core/localization/app_language.dart';

class UnlockScreen extends ConsumerStatefulWidget {
  const UnlockScreen({super.key});

  @override
  ConsumerState<UnlockScreen> createState() => _UnlockScreenState();
}

class _UnlockScreenState extends ConsumerState<UnlockScreen> {
  String _entry = '';
  bool _checking = false;
  bool _biometricEnabled = false;
  int? _remaining;

  @override
  void initState() {
    super.initState();
    _offerBiometrics();
  }

  Future<void> _offerBiometrics() async {
    final enabled =
        await ref.read(pinStoreProvider).biometricEnabled() &&
        await ref.read(biometricsProvider).isAvailable();
    if (!mounted) return;
    setState(() => _biometricEnabled = enabled);
    if (enabled) await _biometric();
  }

  Future<void> _biometric() async {
    if (await ref.read(biometricsProvider).authenticate()) {
      ref.read(lockProvider.notifier).unlockWithBiometrics();
    }
  }

  void _digit(String digit) {
    if (_entry.length >= pinLength || _checking) return;
    setState(() => _entry += digit);
    if (_entry.length == pinLength) _check();
  }

  void _backspace() {
    if (_entry.isEmpty) return;
    setState(() => _entry = _entry.substring(0, _entry.length - 1));
  }

  Future<void> _check() async {
    setState(() => _checking = true);
    final remaining = await ref
        .read(lockProvider.notifier)
        .unlockWithPin(_entry);
    if (!mounted) return;
    setState(() {
      _checking = false;
      _entry = '';
      _remaining = remaining;
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider).value;
    final name = session is SignedIn ? session.me.user.name : null;
    final hint = switch (_remaining) {
      null => tr('اكتب رقمك السري', 'Enter your PIN'),
      1 => tr(
        'الرقم غلط. فاضلك محاولة واحدة وبعدها هتدخل من الأول.',
        'Wrong PIN. One attempt left, then you sign in again.',
      ),
      final left => tr(
        'الرقم غلط. فاضلك $left محاولات.',
        'Wrong PIN. $left attempts left.',
      ),
    };

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            children: [
              const SizedBox(height: 24),
              const LogoMark(size: 56),
              const SizedBox(height: 20),
              Text(
                name == null
                    ? tr('أهلاً بيك', 'Welcome')
                    : tr('أهلاً يا $name', 'Hello, $name'),
                style: NasehTextStyles.h1,
              ),
              const SizedBox(height: 8),
              Semantics(
                liveRegion: true,
                child: Text(
                  hint,
                  textAlign: TextAlign.center,
                  style: NasehTextStyles.body.copyWith(
                    color: _remaining == null
                        ? NasehPalette.of(context).muted
                        : context.tone(NasehColors.danger500),
                  ),
                ),
              ),
              const SizedBox(height: 32),
              PinDots(
                filled: _entry.length,
                hasError: _remaining != null && _entry.isEmpty,
              ),
              const Spacer(),
              PinPad(
                onDigit: _digit,
                onBackspace: _backspace,
                onBiometric: _biometricEnabled ? _biometric : null,
                enabled: !_checking,
              ),
              TextButton(
                onPressed: () => ref.read(sessionProvider.notifier).signOut(),
                child: const NasehText('نسيت الرقم؟ ادخل من الأول'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
