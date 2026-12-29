import 'package:material_ui/material_ui.dart';

const _largestChromeScale = 1.3;

/// Bars, tabs and tiles have a fixed height, so their labels stop growing at
/// this size. Everything people read or type keeps their full text size.
class ChromeTextScale extends StatelessWidget {
  const ChromeTextScale({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => MediaQuery.withClampedTextScaling(
    maxScaleFactor: _largestChromeScale,
    child: child,
  );
}
