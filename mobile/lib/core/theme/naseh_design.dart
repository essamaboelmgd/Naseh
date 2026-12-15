import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

/// Figma text styles. They add what the shared tokens do not carry yet:
/// letter spacing, and line height split evenly above and below as Figma does.
abstract final class NasehType {
  static final display = _even(NasehTextStyles.display, spacing: -0.96);
  static final h1 = _even(NasehTextStyles.h1, spacing: -0.28);
  static final h2 = _even(NasehTextStyles.h2);
  static final h3 = _even(NasehTextStyles.h3);
  static final bodyStrong = _even(NasehTextStyles.bodyStrong);
  static final body = _even(NasehTextStyles.body);
  static final captionMedium = _even(NasehTextStyles.captionMedium);
  static final caption = _even(NasehTextStyles.caption);
  static final micro = _even(NasehTextStyles.micro);
  static final numberXl = _even(NasehTextStyles.numberXl, spacing: -0.44);
  static final numberL = _even(NasehTextStyles.numberL, spacing: -0.28);
  static final numberM = _even(NasehTextStyles.numberM);

  static TextStyle _even(TextStyle style, {double spacing = 0}) =>
      style.copyWith(
        letterSpacing: spacing,
        leadingDistribution: TextLeadingDistribution.even,
      );
}

/// Figma colours that `shared/tokens` does not define yet.
abstract final class NasehExtraColors {
  static const food = Color(0xFFF97316);
  static const transport = Color(0xFFB45309);
  static const shopping = Color(0xFFDB2777);
  static const shoppingSoft = Color(0xFFFCE7F3);
  static const bills = Color(0xFF7C3AED);
  static const billsSoft = Color(0xFFEDE9FE);
  static const fun = Color(0xFF0284C7);
  static const funSoft = Color(0xFFE0F2FE);
  static const avatarBlue = Color(0xFF2F5BEA);

  /// Behind the paper sheet of a shared statement.
  static const paperBackdrop = Color(0xFFE6E9E8);

  /// Dims the page behind a sheet or dialog.
  static const scrim = Color(0x8005130A);
}

abstract final class NasehShadows {
  static const nav = [
    BoxShadow(color: Color(0x14000000), blurRadius: 24, offset: Offset(0, 8)),
  ];
}

/// Radii the Components page uses between the token steps.
abstract final class NasehShape {
  static const double buttonS = 10;
  static const double field = 14;
  static const double tile = 16;
  static const double card = NasehRadius.md;
  static const double dialog = 24;
  static const double sheet = NasehRadius.lg;
}
