import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import '../localization/naseh_localizations.dart';

/// Icon and label on one side, the value on the other, with a chevron when
/// the row can be changed.
class DetailRow extends StatelessWidget {
  const DetailRow({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.valueColor,
    this.verticalPadding = 13,
    this.onTap,
  });

  final LucideIconData icon;
  final String label;
  final String value;
  final Color? valueColor;
  final double verticalPadding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: verticalPadding),
        child: Row(
          children: [
            LucideIcon(icon, size: 18, color: palette.subtle),
            const SizedBox(width: 10),
            NasehText(
              label,
              style: NasehType.body.copyWith(color: palette.muted),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: NasehType.bodyStrong.copyWith(
                  color: valueColor ?? palette.ink,
                ),
              ),
            ),
            if (onTap != null) ...[
              const SizedBox(width: 10),
              LucideIcon(
                rtl ? Lucide.chevronLeft : Lucide.chevronRight,
                size: 16,
                color: palette.subtle,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
