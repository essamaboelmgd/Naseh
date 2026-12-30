import 'package:flutter/services.dart' show SystemUiOverlayStyle;

import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/system_bars.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/brand_gradient.dart';
import '../../../../core/widgets/naseh_button.dart';

/// A11: the plan is ready. The «تقدر تصرف كل يوم» figure and the salary,
/// commitments and savings breakdown come from the server once it computes
/// them, so this page shows the confirmation only.
class ReadyStep extends StatelessWidget {
  const ReadyStep({
    super.key,
    required this.saving,
    required this.error,
    required this.onDone,
  });

  final bool saving;
  final String? error;
  final VoidCallback onDone;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AnnotatedRegion<SystemUiOverlayStyle>(
        value: systemBars(context, onBrand: true),
        child: BrandGradientBox(
          angle: 109.11,
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 34),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Spacer(),
                  Center(
                    child: Container(
                      width: 96,
                      height: 96,
                      decoration: const BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                      ),
                      alignment: Alignment.center,
                      child: const LucideIcon(
                        Lucide.check,
                        size: 48,
                        color: NasehColors.brand500,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  NasehText(
                    'كده خطتك جاهزة!',
                    textAlign: TextAlign.center,
                    style: NasehType.h1.copyWith(color: Colors.white),
                  ),
                  const SizedBox(height: 16),
                  NasehText(
                    'ناصح هيحسب شهرك من يوم القبض، وتقدر تظبط الباقي في أي وقت.',
                    textAlign: TextAlign.center,
                    style: NasehType.body.copyWith(color: Colors.white),
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 16),
                    Text(
                      error!,
                      textAlign: TextAlign.center,
                      style: NasehType.caption.copyWith(color: Colors.white),
                    ),
                  ],
                  const Spacer(),
                  NasehButton(
                    label: 'يلا على الرئيسية',
                    loading: saving,
                    onPressed: onDone,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
