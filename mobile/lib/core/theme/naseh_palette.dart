import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

/// Semantic surfaces used by custom widgets in both color schemes.
class NasehPalette {
  const NasehPalette({
    required this.canvas,
    required this.surface,
    required this.soft,
    required this.line,
    required this.ink,
    required this.muted,
    required this.subtle,
    required this.onInk,
  });

  final Color canvas;
  final Color surface;
  final Color soft;
  final Color line;
  final Color ink;
  final Color muted;
  final Color subtle;
  final Color onInk;

  static const light = NasehPalette(
    canvas: NasehColors.bgCanvas,
    surface: NasehColors.bgSurface,
    soft: NasehColors.bgSoft,
    line: NasehColors.lineDefault,
    ink: NasehColors.ink900,
    muted: NasehColors.ink600,
    subtle: NasehColors.ink400,
    onInk: Colors.white,
  );

  static const dark = NasehPalette(
    canvas: Color(0xFF101513),
    surface: Color(0xFF1B2320),
    soft: Color(0xFF26312B),
    line: Color(0xFF34413A),
    ink: Color(0xFFE7EEEA),
    muted: Color(0xFFB1BDB6),
    subtle: Color(0xFF91A097),
    onInk: Color(0xFF101513),
  );

  static NasehPalette of(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? dark : light;
}
