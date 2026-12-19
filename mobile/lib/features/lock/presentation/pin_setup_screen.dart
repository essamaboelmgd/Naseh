import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/pin_pad.dart';
import '../../auth/application/session_controller.dart';
import '../application/lock_controller.dart';
import '../data/biometrics.dart';
import '../data/pin_store.dart';
import 'biometric_screen.dart';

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
      final enable = await Navigator.of(
        context,
      ).push<bool>(MaterialPageRoute(builder: (_) => const BiometricScreen()));
      await ref
          .read(pinStoreProvider)
          .setBiometricEnabled(enabled: enable ?? false);
    }
    await ref.read(lockProvider.notifier).createPin(_first);
  }

  void _back() {
    if (_saving) return;
    if (_confirming) {
      setState(() {
        _first = '';
        _entry = '';
        _mismatch = false;
      });
    } else {
      ref.read(sessionProvider.notifier).signOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = _confirming ? 'اكتبه تاني للتأكيد' : 'اعمل رمز سري';
    final subtitle = _mismatch
        ? 'الرقمين مش زي بعض. ابدأ من الأول.'
        : '6 أرقام هتفتح بيهم ناصح. محدش يقدر يشوفه ولا احنا.';

    return Scaffold(
      appBar: NasehAppBar(onBack: _back),
      body: Padding(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
        child: Column(
          children: [
            Container(
              width: 64,
              height: 64,
              decoration: const BoxDecoration(
                color: NasehColors.brand50,
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: const LucideIcon(
                Lucide.lock,
                color: NasehColors.brand500,
                size: 28,
              ),
            ),
            const SizedBox(height: 22),
            Text(title, style: NasehType.h1, textAlign: TextAlign.center),
            const SizedBox(height: 22),
            Semantics(
              liveRegion: true,
              child: Text(
                subtitle,
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(
                  color: _mismatch
                      ? NasehColors.danger500
                      : NasehPalette.of(context).muted,
                ),
              ),
            ),
            const SizedBox(height: 22),
            PinDots(filled: _entry.length, hasError: _mismatch),
            const Spacer(),
            PinPad(onDigit: _digit, onBackspace: _backspace, enabled: !_saving),
          ],
        ),
      ),
    );
  }
}
