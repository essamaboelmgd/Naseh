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
    required this.deep,
    required this.brandSoft,
    required this.brandInk,
  });

  final Color canvas;
  final Color surface;
  final Color soft;
  final Color line;
  final Color ink;
  final Color muted;
  final Color subtle;
  final Color onInk;

  /// Fill of the dark hero cards that carry white text. It stays dark in both
  /// themes but never sinks into the page behind it.
  final Color deep;

  /// Tinted brand surface and the brand-coloured text and icons drawn on it.
  final Color brandSoft;
  final Color brandInk;

  static const light = NasehPalette(
    canvas: NasehColors.bgCanvas,
    surface: NasehColors.bgSurface,
    soft: NasehColors.bgSoft,
    line: NasehColors.lineDefault,
    ink: NasehColors.ink900,
    muted: NasehColors.ink600,
    subtle: NasehColors.ink400,
    onInk: Colors.white,
    deep: NasehColors.ink900,
    brandSoft: NasehColors.brand50,
    brandInk: NasehColors.brand600,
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
    deep: Color(0xFF1B2320),
    brandSoft: Color(0xFF1A3A2D),
    brandInk: NasehColors.brand400,
  );

  static NasehPalette of(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? dark : light;
}
