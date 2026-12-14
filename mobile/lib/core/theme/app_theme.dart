import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

abstract final class AppTheme {
  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: NasehColors.brand500,
      primary: NasehColors.brand500,
      onPrimary: Colors.white,
      secondary: NasehColors.accent500,
      error: NasehColors.danger500,
      surface: NasehColors.bgSurface,
      onSurface: NasehColors.ink900,
    );

    final text = const TextTheme(
      displayLarge: NasehTextStyles.display,
      headlineMedium: NasehTextStyles.h1,
      titleLarge: NasehTextStyles.h2,
      titleMedium: NasehTextStyles.h3,
      bodyLarge: NasehTextStyles.bodyStrong,
      bodyMedium: NasehTextStyles.body,
      bodySmall: NasehTextStyles.caption,
      labelLarge: NasehTextStyles.bodyStrong,
      labelMedium: NasehTextStyles.captionMedium,
      labelSmall: NasehTextStyles.micro,
    ).apply(bodyColor: NasehColors.ink900, displayColor: NasehColors.ink900);

    final fieldBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      borderSide: const BorderSide(color: NasehColors.lineDefault),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      fontFamily: NasehFonts.ui,
      textTheme: text,
      scaffoldBackgroundColor: NasehColors.bgCanvas,
      splashFactory: InkSparkle.splashFactory,
      appBarTheme: const AppBarTheme(
        backgroundColor: NasehColors.bgCanvas,
        foregroundColor: NasehColors.ink900,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: NasehTextStyles.h2,
      ),
      cardTheme: CardThemeData(
        color: NasehColors.bgSurface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehRadius.lg),
          side: const BorderSide(color: NasehColors.lineDefault),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: NasehColors.bgSurface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 16,
        ),
        hintStyle: NasehTextStyles.body.copyWith(color: NasehColors.ink400),
        border: fieldBorder,
        enabledBorder: fieldBorder,
        focusedBorder: fieldBorder.copyWith(
          borderSide: const BorderSide(color: NasehColors.brand500, width: 1.5),
        ),
        errorBorder: fieldBorder.copyWith(
          borderSide: const BorderSide(color: NasehColors.danger500),
        ),
        focusedErrorBorder: fieldBorder.copyWith(
          borderSide: const BorderSide(
            color: NasehColors.danger500,
            width: 1.5,
          ),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: NasehColors.bgSurface,
        indicatorColor: NasehColors.brand50,
        surfaceTintColor: Colors.transparent,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => NasehTextStyles.micro.copyWith(
            color: states.contains(WidgetState.selected)
                ? NasehColors.ink900
                : NasehColors.ink600,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: NasehColors.ink900,
        contentTextStyle: NasehTextStyles.body.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehRadius.sm),
        ),
      ),
    );
  }
}
