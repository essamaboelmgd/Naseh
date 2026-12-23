import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';

/// One tab of the row at the top of a green hero.
class HeroTab {
  const HeroTab(this.label, this.onTap, {this.active = false, this.key});

  final String label;
  final VoidCallback onTap;
  final bool active;
  final Key? key;
}

/// The overview, income, net worth and payments tabs of the design's hero.
class HeroTabRow extends StatelessWidget {
  const HeroTabRow({super.key, required this.tabs});

  final List<HeroTab> tabs;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        spacing: 4,
        children: [for (final tab in tabs) _tab(context, tab)],
      ),
    );
  }

  Widget _tab(BuildContext context, HeroTab tab) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Semantics(
      key: tab.key,
      button: true,
      selected: tab.active,
      child: Material(
        color: tab.active
            ? NasehPalette.of(context).surface
            : Colors.transparent,
        shape: const StadiumBorder(),
        child: InkWell(
          onTap: tab.onTap,
          customBorder: const StadiumBorder(),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: NasehText(
              tab.label,
              style: tab.active
                  ? NasehType.bodyStrong.copyWith(
                      color: dark ? NasehColors.brand400 : NasehColors.brand600,
                    )
                  : NasehType.captionMedium.copyWith(color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}

class GlassLabel extends StatelessWidget {
  const GlassLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: NasehType.captionMedium.copyWith(color: Colors.white));
}

/// A translucent white pill on the green hero.
class GlassPill extends StatelessWidget {
  const GlassPill({super.key, required this.children, this.onTap});

  final List<Widget> children;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0x33FFFFFF),
      shape: const StadiumBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const StadiumBorder(),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 4,
            children: children,
          ),
        ),
      ),
    );
  }
}

/// The big white figure of a hero with its currency beside it.
class HeroAmount extends StatelessWidget {
  const HeroAmount({super.key, required this.piastres, required this.currency});

  final int piastres;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final negative = piastres < 0;
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        spacing: 8,
        children: [
          Text(
            '${negative ? '−' : ''}${formatAmount(piastres.abs())}',
            textDirection: TextDirection.ltr,
            style: NasehType.display.copyWith(color: Colors.white),
          ),
          Text(
            currencyLabel(currency),
            style: NasehType.h3.copyWith(color: Colors.white),
          ),
        ],
      ),
    );
  }
}
