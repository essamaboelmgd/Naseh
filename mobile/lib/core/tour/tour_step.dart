import 'package:flutter/widgets.dart';

/// The screen a tour step lives on. The tour opens it before showing the step.
enum TourScreen {
  home(tab: 0),
  transactions(tab: 1),
  planning(tab: 2),
  assistant(tab: 3),
  settings;

  const TourScreen({this.tab});

  /// Index of the bottom-bar tab, or null for a page pushed over the tabs.
  final int? tab;
}

/// One stop of the app tour: where it happens, the real widget to light up and
/// what to say.
@immutable
class TourStep {
  const TourStep({
    required this.screen,
    required this.title,
    required this.body,
    this.anchor,
  });

  final TourScreen screen;

  /// Key of the widget to cut out of the scrim. A step without an anchor, or
  /// whose anchor is not on screen when its turn comes, shows a centred card.
  final GlobalKey? anchor;
  final String title;
  final String body;
}
