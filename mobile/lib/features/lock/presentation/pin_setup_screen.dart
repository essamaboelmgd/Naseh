import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/pin_pad.dart';
import '../application/lock_controller.dart';
import '../data/biometrics.dart';
import '../data/pin_store.dart';

const pinLength = 6;

/// Two passes: choose a PIN, then type it again. Offers fingerprint unlock at the end.
class PinSetupScreen extends ConsumerStatefulWidget {
  const PinSetupScreen({super.key});

  @override
  ConsumerState<PinSetupScreen> createState() => _PinSetupScreenState();
}

class _PinSetupScreenState extends ConsumerState<PinSetupScreen> {
  String _first = '';
  String _entry = '';
  bool _mismatch = false;
  bool _saving = false;

  bool get _confirming => _first.isNotEmpty;

  void _digit(String digit) {
    if (_entry.length >= pinLength || _saving) return;
    setState(() {
      _mismatch = false;
      _entry += digit;
    });
    if (_entry.length == pinLength) _complete();
  }

  void _backspace() {
    if (_entry.isEmpty) return;
    setState(() => _entry = _entry.substring(0, _entry.length - 1));
  }

  Future<void> _complete() async {
    if (!_confirming) {
      setState(() {
        _first = _entry;
        _entry = '';
      });
      return;
    }
    if (_entry != _first) {
      setState(() {
        _mismatch = true;
        _first = '';
        _entry = '';
      });
      return;
    }

    setState(() => _saving = true);
    final biometrics = ref.read(biometricsProvider);
    if (await biometrics.isAvailable() && mounted) {
      final enable = await showModalBottomSheet<bool>(
        context: context,
        showDragHandle: true,
        builder: (_) => const _BiometricOffer(),
      );
      await ref
          .read(pinStoreProvider)
          .setBiometricEnabled(enabled: enable ?? false);
    }
    await ref.read(lockProvider.notifier).createPin(_first);
  }

  @override
  Widget build(BuildContext context) {
    final title = _confirming ? 'اكتبه تاني للتأكيد' : 'اعمل رقم سري';
    final subtitle = _mismatch
        ? 'الرقمين مش زي بعض. ابدأ من الأول.'
        : 'هتفتح بيه ناصح كل مرة. 6 أرقام محدش يعرفها غيرك.';

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            children: [
              const Spacer(),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: const BoxDecoration(
                  color: NasehColors.brand50,
                  shape: BoxShape.circle,
                ),
                child: const LucideIcon(
                  Lucide.lock,
                  color: NasehColors.brand600,
                  size: 28,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                title,
                style: NasehTextStyles.h1,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Semantics(
                liveRegion: true,
                child: Text(
                  subtitle,
                  textAlign: TextAlign.center,
                  style: NasehTextStyles.body.copyWith(
                    color: _mismatch
                        ? NasehColors.danger500
                        : NasehColors.ink600,
                  ),
                ),
              ),
              const SizedBox(height: 32),
              PinDots(filled: _entry.length, hasError: _mismatch),
              const Spacer(),
              PinPad(
                onDigit: _digit,
                onBackspace: _backspace,
                enabled: !_saving,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BiometricOffer extends StatelessWidget {
  const _BiometricOffer();

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const LucideIcon(
              Lucide.finger,
              size: 48,
              color: NasehColors.brand500,
            ),
            const SizedBox(height: 12),
            const Text('تفتح بالبصمة؟', style: NasehTextStyles.h2),
            const SizedBox(height: 6),
            Text(
              'أسرع من الرقم السري، والرقم هيفضل موجود لو البصمة ما اشتغلتش.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 24),
            NasehButton(
              label: 'أيوه، فعّل البصمة',
              onPressed: () => Navigator.pop(context, true),
            ),
            const SizedBox(height: 8),
            NasehButton(
              label: 'مش دلوقتي',
              variant: NasehButtonVariant.secondary,
              onPressed: () => Navigator.pop(context, false),
            ),
          ],
        ),
      ),
    );
  }
}
