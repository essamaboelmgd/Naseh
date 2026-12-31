import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/localization/app_language.dart';

class _Panel extends StatelessWidget {
  const _Panel({required this.child, required this.padding});
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Material(
    color: NasehPalette.of(context).surface,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(NasehRadius.md),
      side: BorderSide(color: NasehPalette.of(context).line),
    ),
    clipBehavior: Clip.antiAlias,
    child: Padding(padding: padding.add(const EdgeInsets.all(1)), child: child),
  );
}

class SettingsSection extends StatelessWidget {
  const SettingsSection({super.key, this.title, required this.rows});

  final String? title;
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (title != null) ...[
          Semantics(
            header: true,
            child: NasehText(
              title!,
              style: NasehType.captionMedium.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        _Panel(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          child: Column(children: rows),
        ),
      ],
    );
  }
}

/// One row of a panel: icon tile, label, and whatever sits at the far end.
class SettingsRow extends StatelessWidget {
  const SettingsRow({
    super.key,
    required this.icon,
    required this.label,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.danger = false,
    this.accentTile = false,
  });

  final LucideIconData icon;
  final String label;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final bool danger;
  final bool accentTile;

  @override
  Widget build(BuildContext context) {
    final tile = danger
        ? context.tone(NasehColors.danger50)
        : accentTile
        ? context.tone(NasehColors.brand50)
        : NasehPalette.of(context).soft;
    final tint = danger
        ? context.tone(NasehColors.danger500)
        : accentTile
        ? context.tone(NasehColors.brand600)
        : NasehPalette.of(context).ink;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: tile,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Center(child: LucideIcon(icon, size: 18, color: tint)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NasehText(
                    label,
                    style: NasehType.body.copyWith(
                      color: danger
                          ? context.tone(NasehColors.danger500)
                          : NasehPalette.of(context).ink,
                    ),
                  ),
                  if (subtitle case final text?)
                    NasehText(
                      text,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                ],
              ),
            ),
            if (trailing != null) ...[const SizedBox(width: 12), trailing!],
          ],
        ),
      ),
    );
  }
}

class SettingsValue extends StatelessWidget {
  const SettingsValue(this.text, {super.key, this.color});

  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: NasehType.caption.copyWith(
      color: color ?? NasehPalette.of(context).muted,
    ),
  );
}

class SettingsChevron extends StatelessWidget {
  const SettingsChevron({super.key, this.color});

  final Color? color;

  @override
  Widget build(BuildContext context) => LucideIcon(
    forwardChevron(context),
    size: 16,
    color: color ?? context.tone(NasehColors.ink400),
  );
}

/// The signed-in user: avatar, name, month start and currency.
class ProfileCard extends StatelessWidget {
  const ProfileCard({
    super.key,
    required this.name,
    required this.subtitle,
    required this.premium,
  });

  final String name;
  final String subtitle;
  final bool premium;

  @override
  Widget build(BuildContext context) {
    final trimmed = name.trim();
    return _Panel(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: NasehColors.brand500,
              shape: BoxShape.circle,
            ),
            child: Text(
              trimmed.isEmpty
                  ? tr('؟', '?')
                  : String.fromCharCode(trimmed.runes.first),
              style: NasehType.h2.copyWith(color: Colors.white, fontSize: 22),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: NasehType.h3.copyWith(
                    color: NasehPalette.of(context).ink,
                  ),
                ),
                const SizedBox(height: 2),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: NasehText(
                    subtitle,
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (premium) ...[const SizedBox(width: 12), const _PremiumBadge()],
        ],
      ),
    );
  }
}

class _PremiumBadge extends StatelessWidget {
  const _PremiumBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.accent50),
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          LucideIcon(
            Lucide.crown,
            size: 12,
            color: context.tone(NasehColors.ink900),
          ),
          const SizedBox(width: 4),
          Text(
            Localizations.localeOf(context).languageCode == 'en'
                ? 'Premium'
                : tr('بريميوم', 'Premium'),
            style: NasehType.micro.copyWith(
              color: context.tone(NasehColors.ink900),
            ),
          ),
        ],
      ),
    );
  }
}
