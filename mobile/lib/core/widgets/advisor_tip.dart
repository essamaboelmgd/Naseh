import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import 'naseh_card.dart';
import '../localization/app_language.dart';
import '../localization/naseh_localizations.dart';

/// Where the design has ناصح speak up.
class AdvisorTip extends StatelessWidget {
  const AdvisorTip({super.key, required this.body, required this.onTap});

  final String body;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: NasehCard(
        color: context.tone(NasehColors.brand50),
        bordered: false,
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 10,
          children: [
            Row(
              spacing: 8,
              children: [
                Container(
                  width: 30,
                  height: 30,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: NasehColors.brand500,
                    borderRadius: BorderRadius.circular(NasehShape.buttonS),
                  ),
                  child: const LucideIcon(
                    Lucide.spark,
                    size: 16,
                    color: Colors.white,
                  ),
                ),
                Text(tr('ناصح بيقولك', 'Naseh says'), style: NasehType.h3),
              ],
            ),
            NasehText(body, style: NasehType.body),
          ],
        ),
      ),
    );
  }
}
