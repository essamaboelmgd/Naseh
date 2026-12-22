import 'package:flutter/widgets.dart';

/// One stop of a coach-mark tour: the real widget to light up and what to say.
@immutable
class TourStep {
  const TourStep({
    required this.anchor,
    required this.title,
    required this.body,
  });

  /// Key of the widget to cut out of the scrim. A step whose anchor is not on
  /// screen when its turn comes is skipped.
  final GlobalKey anchor;
  final String title;
  final String body;
}
