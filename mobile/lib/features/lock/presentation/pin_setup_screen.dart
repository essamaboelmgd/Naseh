import 'package:material_ui/material_ui.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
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
  const PinSetupScreen({super.key, this.changing = false});

  final bool changing;

  @override
  ConsumerState<PinSetupScreen> createState() => _PinSetupScreenState();
}

class _PinSetupScreenState extends ConsumerState<PinSetupScreen> {
  String _first = '';
  String _entry = '';
  bool _mismatch = false;
  bool _saving = false;
  bool _verified = false;
  int? _remaining;
  bool get _checkingCurrent => widget.changing && !_verified;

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
    if (_saving || _entry.isEmpty) return;
    setState(() => _entry = _entry.substring(0, _entry.length - 1));
  }

  Future<void> _complete() async {
    if (_checkingCurrent) {
      setState(() => _saving = true);
      try {
        final remaining = await ref
            .read(lockProvider.notifier)
            .unlockWithPin(_entry);
        if (!mounted) return;
        setState(() {
          _verified = remaining == null;
          _remaining = remaining;
          _entry = '';
        });
      } finally {
        if (mounted) setState(() => _saving = false);
      }
      return;
    }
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
    if (widget.changing) {
      try {
        await ref.read(lockProvider.notifier).createPin(_first);
        if (mounted) Navigator.pop(context);
      } finally {
        if (mounted) setState(() => _saving = false);
      }
      return;
    }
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
    } else if (widget.changing) {
      Navigator.maybePop(context);
    } else {
      ref.read(sessionProvider.notifier).signOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = _checkingCurrent
        ? tr('اكتب رمزك الحالي', 'Enter your current PIN')
        : _confirming
        ? tr('اكتبه تاني للتأكيد', 'Enter it again to confirm')
        : widget.changing
        ? tr('اختار رمز سري جديد', 'Choose a new PIN')
        : tr('اعمل رمز سري', 'Create a PIN');
    final subtitle = _checkingCurrent
        ? (_remaining == null
              ? tr(
                  'أكد رمزك الحالي قبل تغييره.',
                  'Confirm your current PIN before changing it.',
                )
              : tr('الرمز غلط. حاول مرة تانية.', 'Incorrect PIN. Try again.'))
        : _mismatch
        ? tr(
            'الرقمين مش زي بعض. ابدأ من الأول.',
            'The numbers don’t match. Start again.',
          )
        : tr(
            '6 أرقام هتفتح بيهم ناصح. محدش يقدر يشوفه ولا احنا.',
            'Use this 6-digit PIN to unlock Naseh. No one else can see it, including us.',
          );

    return Scaffold(
      appBar: NasehAppBar(onBack: _back),
      body: Padding(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
        child: Column(
          children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: context.tone(NasehColors.brand50),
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
            NasehText(title, style: NasehType.h1, textAlign: TextAlign.center),
            const SizedBox(height: 22),
            Semantics(
              liveRegion: true,
              child: NasehText(
                subtitle,
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(
                  color: _mismatch
                      ? context.tone(NasehColors.danger500)
                      : NasehPalette.of(context).muted,
                ),
              ),
            ),
            const SizedBox(height: 22),
            PinDots(
              filled: _entry.length,
              hasError: _mismatch || (_checkingCurrent && _remaining != null),
            ),
            const Spacer(),
            PinPad(onDigit: _digit, onBackspace: _backspace, enabled: !_saving),
          ],
        ),
      ),
    );
  }
}
