import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app_tour.dart';
import 'tour_overlay.dart';
import 'tour_step.dart';

/// Shows the tour overlay when the current step belongs to the host: the home
/// shell hosts every step except settings, the settings page hosts its own.
class TourLayer extends ConsumerWidget {
  const TourLayer({super.key, required this.onSettings});

  final bool onSettings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tour = ref.watch(appTourProvider);
    if (tour == null) return const SizedBox.shrink();
    if ((tour.current.screen == TourScreen.settings) != onSettings) {
      return const SizedBox.shrink();
    }
    final controller = ref.read(appTourProvider.notifier);
    return TourOverlay(
      step: tour.current,
      index: tour.index,
      count: tour.steps.length,
      onNext: controller.next,
      onBack: controller.back,
      onSkip: controller.finish,
    );
  }
}

/// A pushed page that hosts tour steps: the overlay on top and back going to
/// the previous step while the tour runs.
class TourScope extends ConsumerWidget {
  const TourScope({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final running = ref.watch(appTourProvider) != null;
    return PopScope(
      canPop: !running,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) ref.read(appTourProvider.notifier).back();
      },
      child: Stack(
        fit: StackFit.expand,
        children: [child, const TourLayer(onSettings: true)],
      ),
    );
  }
}
