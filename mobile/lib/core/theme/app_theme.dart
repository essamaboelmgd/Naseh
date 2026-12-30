import 'package:material_ui/material_ui.dart';

import 'naseh_design.dart';
import 'naseh_palette.dart';
import 'tokens.g.dart';

export 'naseh_design.dart';
export 'naseh_palette.dart';

/// Material defaults dressed as the Figma Components page, so screens
/// without their own frame look the same as the ones that have one.
abstract final class AppTheme {
  static const _hairline = BorderSide(color: NasehColors.lineDefault);

  static ThemeData dark() {
    final base = light();
    const canvas = Color(0xFF101513);
    const surface = Color(0xFF1B2320);
    const ink = Color(0xFFE7EEEA);
    const muted = Color(0xFFB1BDB6);
    const line = Color(0xFF34413A);
    final scheme = ColorScheme.fromSeed(
      seedColor: NasehColors.brand500,
      brightness: Brightness.dark,
      primary: NasehColors.brand400,
      surface: surface,
      onSurface: ink,
    ).copyWith(onSurfaceVariant: muted, outline: line, outlineVariant: line);
    return base.copyWith(
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: canvas,
      textTheme: base.textTheme.apply(bodyColor: ink, displayColor: ink),
      iconTheme: const IconThemeData(color: ink, size: 20),
      cardTheme: const CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
      ),
      inputDecorationTheme: _fields(dark: true),
      listTileTheme: base.listTileTheme.copyWith(
        textColor: ink,
        iconColor: muted,
        titleTextStyle: NasehType.bodyStrong.copyWith(color: ink),
        subtitleTextStyle: NasehType.caption.copyWith(color: muted),
        leadingAndTrailingTextStyle: NasehType.captionMedium.copyWith(
          color: muted,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: _button(background: ink, foreground: canvas),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: _button(
          background: surface,
          foreground: ink,
        ).copyWith(side: const WidgetStatePropertyAll(BorderSide(color: line))),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: NasehColors.brand400),
      ),
      popupMenuTheme: base.popupMenuTheme.copyWith(
        color: surface,
        textStyle: NasehType.captionMedium.copyWith(color: ink),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.tile),
          side: const BorderSide(color: line),
        ),
      ),
      datePickerTheme: base.datePickerTheme.copyWith(
        backgroundColor: surface,
        headerForegroundColor: ink,
        dividerColor: line,
      ),
      bottomSheetTheme: base.bottomSheetTheme.copyWith(
        backgroundColor: surface,
        modalBackgroundColor: surface,
        dragHandleColor: line,
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: surface,
        selectedColor: ink,
        side: const BorderSide(color: line),
        labelStyle: NasehType.captionMedium.copyWith(
          color: WidgetStateColor.resolveWith(
            (states) => states.contains(WidgetState.selected) ? canvas : ink,
          ),
        ),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: base.segmentedButtonTheme.style?.copyWith(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? surface
                : NasehPalette.dark.soft,
          ),
          foregroundColor: const WidgetStatePropertyAll(ink),
          side: const WidgetStatePropertyAll(BorderSide(color: line)),
        ),
      ),
      tabBarTheme: base.tabBarTheme.copyWith(
        labelColor: canvas,
        unselectedLabelColor: muted,
        indicator: const ShapeDecoration(color: ink, shape: StadiumBorder()),
      ),

      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        titleTextStyle: NasehType.h2.copyWith(color: ink),
        contentTextStyle: NasehType.body.copyWith(color: muted),
      ),
    );
  }

  static ThemeData light() {
    final scheme =
        ColorScheme.fromSeed(
          seedColor: NasehColors.brand500,
          primary: NasehColors.brand600,
          onPrimary: Colors.white,
          secondary: NasehColors.accent500,
          error: NasehColors.danger600,
          surface: NasehColors.bgSurface,
          onSurface: NasehColors.ink900,
        ).copyWith(
          onSurfaceVariant: NasehColors.ink600,
          outline: NasehColors.lineDefault,
          outlineVariant: NasehColors.lineDefault,
          surfaceContainerLow: NasehColors.bgSurface,
          surfaceContainer: NasehColors.bgSurface,
          surfaceContainerHigh: NasehColors.bgSurface,
          surfaceContainerHighest: NasehColors.bgSoft,
          surfaceTint: Colors.transparent,
        );

    final text = TextTheme(
      displayLarge: NasehType.display,
      headlineMedium: NasehType.h1,
      titleLarge: NasehType.h2,
      titleMedium: NasehType.h3,
      bodyLarge: NasehType.bodyStrong,
      bodyMedium: NasehType.body,
      bodySmall: NasehType.caption,
      labelLarge: NasehType.bodyStrong,
      labelMedium: NasehType.captionMedium,
      labelSmall: NasehType.micro,
    ).apply(bodyColor: NasehColors.ink900, displayColor: NasehColors.ink900);

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      fontFamily: NasehFonts.ui,
      textTheme: text,
      scaffoldBackgroundColor: NasehColors.bgCanvas,
      splashFactory: InkRipple.splashFactory,
      iconTheme: const IconThemeData(color: NasehColors.ink900, size: 20),
      cardTheme: CardThemeData(
        color: NasehColors.bgSurface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.card),
          side: _hairline,
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: NasehColors.lineDefault,
        thickness: 1,
        space: 1,
      ),
      listTileTheme: ListTileThemeData(
        iconColor: NasehColors.ink400,
        titleTextStyle: NasehType.bodyStrong.copyWith(
          color: NasehColors.ink900,
        ),
        subtitleTextStyle: NasehType.caption.copyWith(
          color: NasehColors.ink600,
        ),
        leadingAndTrailingTextStyle: NasehType.captionMedium.copyWith(
          color: NasehColors.ink600,
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16),
      ),
      inputDecorationTheme: _fields(),
      filledButtonTheme: FilledButtonThemeData(
        style: _button(
          background: NasehColors.ink900,
          foreground: Colors.white,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: _button(
          background: NasehColors.bgSurface,
          foreground: NasehColors.ink900,
        ).copyWith(side: const WidgetStatePropertyAll(_hairline)),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: NasehColors.brand600,
          textStyle: NasehType.captionMedium,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NasehShape.buttonS),
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: NasehColors.bgSurface,
        selectedColor: NasehColors.ink900,
        side: _hairline,
        shape: const StadiumBorder(),
        showCheckmark: false,
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        labelStyle: NasehType.captionMedium.copyWith(
          color: WidgetStateColor.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? Colors.white
                : NasehColors.ink900,
          ),
        ),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: ButtonStyle(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? NasehColors.bgSurface
                : NasehColors.bgSoft,
          ),
          foregroundColor: const WidgetStatePropertyAll(NasehColors.ink900),
          side: const WidgetStatePropertyAll(_hairline),
          textStyle: WidgetStatePropertyAll(NasehType.captionMedium),
          shape: const WidgetStatePropertyAll(StadiumBorder()),
        ),
      ),
      tabBarTheme: TabBarThemeData(
        labelStyle: NasehType.bodyStrong,
        unselectedLabelStyle: NasehType.captionMedium,
        labelColor: Colors.white,
        unselectedLabelColor: NasehColors.ink600,
        indicatorSize: TabBarIndicatorSize.tab,
        indicator: const ShapeDecoration(
          color: NasehColors.ink900,
          shape: StadiumBorder(),
        ),
        dividerColor: Colors.transparent,
        splashBorderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: const WidgetStatePropertyAll(Colors.white),
        trackColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? NasehColors.brand500
              : NasehColors.lineDefault,
        ),
        trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
      ),
      checkboxTheme: CheckboxThemeData(
        side: const BorderSide(color: NasehColors.ink400, width: 1.5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: NasehColors.bgSurface,
        modalBackgroundColor: NasehColors.bgSurface,
        modalBarrierColor: NasehExtraColors.scrim,
        dragHandleColor: NasehColors.lineDefault,
        dragHandleSize: Size(40, 5),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(NasehShape.sheet),
          ),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: NasehColors.bgSurface,
        barrierColor: NasehExtraColors.scrim,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.dialog),
        ),
        titleTextStyle: NasehType.h2.copyWith(color: NasehColors.ink900),
        contentTextStyle: NasehType.body.copyWith(color: NasehColors.ink600),
      ),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: NasehColors.bgSurface,
        headerForegroundColor: NasehColors.ink900,
        dividerColor: NasehColors.lineDefault,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.dialog),
        ),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: NasehColors.bgSurface,
        textStyle: NasehType.captionMedium.copyWith(color: NasehColors.ink900),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.tile),
          side: _hairline,
        ),
      ),
      sliderTheme: SliderThemeData(
        activeTrackColor: NasehColors.brand500,
        inactiveTrackColor: NasehColors.lineDefault,
        thumbColor: NasehColors.brand500,
        overlayColor: NasehColors.brand500.withValues(alpha: 0.12),
        trackHeight: 6,
        trackShape: const RoundedRectSliderTrackShape(),
        thumbShape: const RoundSliderThumbShape(
          enabledThumbRadius: 11,
          elevation: 0,
          pressedElevation: 0,
        ),
        tickMarkShape: SliderTickMarkShape.noTickMark,
        valueIndicatorColor: NasehColors.ink900,
        valueIndicatorTextStyle: NasehType.captionMedium.copyWith(
          color: Colors.white,
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: NasehColors.brand500,
        linearTrackColor: NasehColors.bgSoft,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        elevation: 0,
        backgroundColor: NasehColors.ink900,
        actionTextColor: NasehColors.brand400,
        insetPadding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
        contentTextStyle: NasehType.bodyStrong.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.tile),
        ),
      ),
    );
  }

  static ButtonStyle _button({
    required Color background,
    required Color foreground,
  }) => FilledButton.styleFrom(
    backgroundColor: background,
    foregroundColor: foreground,
    minimumSize: const Size(0, 52),
    padding: const EdgeInsets.symmetric(horizontal: 24),
    textStyle: NasehType.bodyStrong,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(NasehShape.field),
    ),
  );

  static InputDecorationThemeData _fields({bool dark = false}) {
    final palette = dark ? NasehPalette.dark : NasehPalette.light;
    OutlineInputBorder border([Color? color]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(NasehShape.field),
      borderSide: color == null
          ? BorderSide.none
          : BorderSide(color: color, width: 1.5),
    );

    return InputDecorationThemeData(
      filled: true,
      fillColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.error)) {
          return dark ? palette.soft : NasehColors.danger50;
        }
        if (states.contains(WidgetState.focused)) return palette.surface;
        return palette.soft;
      }),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
      hintStyle: NasehType.body.copyWith(color: palette.subtle),
      helperStyle: NasehType.caption.copyWith(color: palette.muted),
      errorStyle: NasehType.caption.copyWith(
        color: palette.tone(NasehColors.danger500),
      ),
      suffixStyle: NasehType.captionMedium.copyWith(color: palette.muted),
      labelStyle: NasehType.body.copyWith(color: palette.muted),
      prefixIconColor: palette.subtle,
      suffixIconColor: palette.subtle,
      border: border(),
      enabledBorder: border(),
      disabledBorder: border(),
      focusedBorder: border(NasehColors.brand500),
      errorBorder: border(NasehColors.danger500),
      focusedErrorBorder: border(NasehColors.danger500),
    );
  }
}
