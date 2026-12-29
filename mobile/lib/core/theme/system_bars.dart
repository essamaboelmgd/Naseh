import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:material_ui/material_ui.dart';

/// Status and navigation bar icons that stay readable over the page.
/// [onBrand] is for pages whose top is the green gradient in both themes.
SystemUiOverlayStyle systemBars(BuildContext context, {bool onBrand = false}) {
  final theme = Theme.of(context);
  final dark = theme.brightness == Brightness.dark;
  final pageIcons = dark ? Brightness.light : Brightness.dark;
  final topIcons = onBrand ? Brightness.light : pageIcons;
  return SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: topIcons,
    // iOS names the bar's own brightness, the opposite of its icons.
    statusBarBrightness: topIcons == Brightness.light
        ? Brightness.dark
        : Brightness.light,
    systemNavigationBarColor: theme.scaffoldBackgroundColor,
    systemNavigationBarIconBrightness: pageIcons,
  );
}
