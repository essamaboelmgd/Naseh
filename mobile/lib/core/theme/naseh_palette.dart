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

  /// [light] as this scheme shows it. The design names its tints and accents
  /// for a white page; on the dark one a tint becomes a deep shade and an
  /// accent a bright one, each pair at 4.5:1 or more.
  Color tone(Color light) =>
      identical(this, dark) ? _darkTones[light.toARGB32()] ?? light : light;

  static NasehPalette of(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? dark : light;
}

extension NasehTones on BuildContext {
  Color tone(Color light) => NasehPalette.of(this).tone(light);
}

final _darkTones = <int, Color>{
  NasehColors.bgSoft.toARGB32(): const Color(0xFF26312B),
  NasehColors.ink900.toARGB32(): const Color(0xFFE7EEEA),
  NasehColors.ink600.toARGB32(): const Color(0xFFB1BDB6),
  NasehColors.ink400.toARGB32(): const Color(0xFF91A097),
  NasehColors.brand50.toARGB32(): const Color(0xFF1A3A2D),
  NasehColors.brand600.toARGB32(): const Color(0xFF22D493),
  NasehColors.brand700.toARGB32(): const Color(0xFF22D493),
  NasehColors.danger50.toARGB32(): const Color(0xFF41262A),
  NasehColors.danger500.toARGB32(): const Color(0xFFFF8A8D),
  NasehColors.danger600.toARGB32(): const Color(0xFFFF8A8D),
  NasehColors.warning50.toARGB32(): const Color(0xFF3D3117),
  NasehColors.warning700.toARGB32(): const Color(0xFFFBBF5A),
  NasehColors.info50.toARGB32(): const Color(0xFF232F52),
  NasehColors.info500.toARGB32(): const Color(0xFF93ABFF),
  NasehColors.orange50.toARGB32(): const Color(0xFF43291A),
  NasehColors.orange400.toARGB32(): const Color(0xFFFF9A56),
  NasehColors.orange500.toARGB32(): const Color(0xFFFF9A56),
  NasehColors.accent50.toARGB32(): const Color(0xFF3B3216),
  NasehColors.teal50.toARGB32(): const Color(0xFF17383E),
  NasehColors.teal500.toARGB32(): const Color(0xFF4CC7D9),
  NasehColors.violet50.toARGB32(): const Color(0xFF332A52),
  NasehColors.violet100.toARGB32(): const Color(0xFF332A52),
  NasehColors.violet500.toARGB32(): const Color(0xFFB79DFF),
  NasehColors.violet600.toARGB32(): const Color(0xFFB79DFF),
  NasehColors.sky100.toARGB32(): const Color(0xFF17364A),
  NasehColors.sky600.toARGB32(): const Color(0xFF5DBDF5),
  NasehColors.pink50.toARGB32(): const Color(0xFF43253A),
  NasehColors.pink100.toARGB32(): const Color(0xFF43253A),
  NasehColors.pink500.toARGB32(): const Color(0xFFF58BBC),
  NasehColors.pink600.toARGB32(): const Color(0xFFF58BBC),
};
