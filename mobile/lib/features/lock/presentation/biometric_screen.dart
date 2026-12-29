import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_toggle.dart';

/// A7: offers fingerprint unlock after the PIN is set. Pops with the choice.
class BiometricScreen extends StatefulWidget {
  const BiometricScreen({super.key});

  @override
  State<BiometricScreen> createState() => _BiometricScreenState();
}

class _BiometricScreenState extends State<BiometricScreen> {
  bool _enabled = true;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const NasehAppBar(showBack: true),
      body: Padding(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
        child: SafeArea(
          top: false,
          bottom: false,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Spacer(),
              Center(
                child: Container(
                  width: 120,
                  height: 120,
                  decoration: BoxDecoration(
                    color: context.tone(NasehColors.brand50),
                    shape: BoxShape.circle,
                  ),
                  alignment: Alignment.center,
                  child: const LucideIcon(
                    Lucide.finger,
                    size: 54,
                    color: NasehColors.brand500,
                  ),
                ),
              ),
              const SizedBox(height: 18),
              NasehText(
                'افتح ناصح ببصمتك',
                textAlign: TextAlign.center,
                style: NasehType.h1,
              ),
              const SizedBox(height: 18),
              NasehText(
                'أسرع من الرمز، وفلوسك محدش يشوفها غيرك. تقدر تغيرها بعدين من الإعدادات.',
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                decoration: BoxDecoration(
                  color: NasehPalette.of(context).surface,
                  borderRadius: BorderRadius.circular(NasehRadius.md),
                  border: Border.all(color: NasehPalette.of(context).line),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: NasehText(
                        'البصمة أو Face ID',
                        style: NasehType.bodyStrong.copyWith(
                          color: NasehPalette.of(context).ink,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    NasehToggle(
                      value: _enabled,
                      onChanged: (value) => setState(() => _enabled = value),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              NasehButton(
                label: 'فعّل البصمة',
                onPressed: () => Navigator.pop(context, _enabled),
              ),
              const SizedBox(height: 18),
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  foregroundColor: NasehPalette.of(context).muted,
                ),
                child: NasehText('مش دلوقتي', style: NasehType.bodyStrong),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
