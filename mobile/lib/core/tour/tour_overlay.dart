import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import '../widgets/naseh_button.dart';
import 'tour_step.dart';

const _scrim = Color(0xC4090D12);
const _holePadding = 8.0;
const _cardGap = 16.0;
const _stepDuration = Duration(milliseconds: 280);

/// A dimmed scrim with a cut-out around [step]'s anchor and a card that says
/// what it is. Tapping the scrim does nothing; the buttons drive the tour.
class TourOverlay extends StatefulWidget {
  const TourOverlay({
    super.key,
    required this.step,
    required this.index,
    required this.count,
    required this.onNext,
    required this.onSkip,
  });

  final TourStep step;
  final int index;
  final int count;
  final VoidCallback onNext;
  final VoidCallback onSkip;

  @override
  State<TourOverlay> createState() => _TourOverlayState();
}

class _TourOverlayState extends State<TourOverlay> with WidgetsBindingObserver {
  Rect? _target;

  bool get _isLast => widget.index == widget.count - 1;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _locateAfterFrame();
  }

  @override
  void didUpdateWidget(TourOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.step != widget.step) _locateAfterFrame();
  }

  @override
  void didChangeMetrics() => _locateAfterFrame();

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _locateAfterFrame() {
    final step = widget.step;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && step == widget.step) _locate(step);
    });
  }

  Rect? _measure(BuildContext anchor) {
    final box = anchor.findRenderObject();
    if (box is! RenderBox || !box.attached || !box.hasSize) return null;
    return box.localToGlobal(Offset.zero) & box.size;
  }

  void _locate(TourStep step) {
    final anchor = step.anchor.currentContext;
    if (anchor == null) return widget.onNext();
    var rect = _measure(anchor);
    if (rect == null) return widget.onNext();
    final screen = Offset.zero & MediaQuery.sizeOf(context);
    if (!screen.contains(rect.topLeft) || !screen.contains(rect.bottomRight)) {
      Scrollable.ensureVisible(anchor, alignment: 0.3, duration: Duration.zero);
      rect = _measure(anchor) ?? rect;
    }
    setState(() => _target = rect);
  }

  @override
  Widget build(BuildContext context) {
    final target = _target;
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final duration = reduceMotion ? Duration.zero : _stepDuration;
    return Stack(
      fit: StackFit.expand,
      children: [
        GestureDetector(behavior: HitTestBehavior.opaque, onTap: () {}),
        if (target != null)
          IgnorePointer(
            child: TweenAnimationBuilder<Rect?>(
              tween: RectTween(end: target),
              duration: duration,
              curve: Curves.easeInOutCubic,
              builder: (context, hole, _) => CustomPaint(
                size: Size.infinite,
                painter: _ScrimPainter(hole: hole),
              ),
            ),
          )
        else
          const IgnorePointer(child: ColoredBox(color: _scrim)),
        if (target != null)
          CustomSingleChildLayout(
            delegate: _CardLayout(target: target),
            child: _TourCard(
              step: widget.step,
              index: widget.index,
              count: widget.count,
              isLast: _isLast,
              reduceMotion: reduceMotion,
              onNext: widget.onNext,
              onSkip: widget.onSkip,
            ),
          ),
      ],
    );
  }
}

class _ScrimPainter extends CustomPainter {
  const _ScrimPainter({required this.hole});

  final Rect? hole;

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(Offset.zero & size);
    final rect = hole;
    if (rect == null) {
      canvas.drawPath(path, Paint()..color = _scrim);
      return;
    }
    final padded = rect.inflate(_holePadding);
    final shape = RRect.fromRectAndRadius(
      padded,
      Radius.circular(math.min(22, padded.shortestSide / 2)),
    );
    path.addRRect(shape);
    canvas
      ..drawPath(path, Paint()..color = _scrim)
      ..drawRRect(
        shape,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = const Color(0xE6FFFFFF),
      );
  }

  @override
  bool shouldRepaint(_ScrimPainter oldDelegate) => oldDelegate.hole != hole;
}

/// Puts the card below the target, else above it, else pinned to the bottom.
class _CardLayout extends SingleChildLayoutDelegate {
  const _CardLayout({required this.target});

  final Rect target;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints.tightFor(width: constraints.maxWidth - 40);

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final padded = target.inflate(_holePadding);
    final below = padded.bottom + _cardGap;
    final above = padded.top - _cardGap - childSize.height;
    final dx = (size.width - childSize.width) / 2;
    if (below + childSize.height <= size.height - 24) return Offset(dx, below);
    if (above >= 48) return Offset(dx, above);
    return Offset(dx, size.height - childSize.height - 24);
  }

  @override
  bool shouldRelayout(_CardLayout oldDelegate) => oldDelegate.target != target;
}

class _TourCard extends StatelessWidget {
  const _TourCard({
    required this.step,
    required this.index,
    required this.count,
    required this.isLast,
    required this.reduceMotion,
    required this.onNext,
    required this.onSkip,
  });

  final TourStep step;
  final int index;
  final int count;
  final bool isLast;
  final bool reduceMotion;
  final VoidCallback onNext;
  final VoidCallback onSkip;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Material(
        color: palette.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: BorderSide(color: palette.line),
        ),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 8,
            children: [
              NasehText(
                step.title,
                style: NasehType.h3.copyWith(color: palette.ink),
              ),
              NasehText(
                step.body,
                style: NasehType.body.copyWith(color: palette.muted),
              ),
              const SizedBox(height: 4),
              _Dots(count: count, index: index, reduceMotion: reduceMotion),
              const SizedBox(height: 4),
              Row(
                spacing: 8,
                children: [
                  if (!isLast)
                    Expanded(
                      child: NasehButton(
                        label: 'تخطي',
                        variant: NasehButtonVariant.soft,
                        size: NasehButtonSize.medium,
                        onPressed: onSkip,
                      ),
                    ),
                  Expanded(
                    flex: 2,
                    child: NasehButton(
                      label: isLast ? 'يلا نبدأ' : 'التالي',
                      variant: NasehButtonVariant.brand,
                      size: NasehButtonSize.medium,
                      onPressed: onNext,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Dots extends StatelessWidget {
  const _Dots({
    required this.count,
    required this.index,
    required this.reduceMotion,
  });

  final int count;
  final int index;
  final bool reduceMotion;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      label: '${index + 1} / $count',
      excludeSemantics: true,
      child: Row(
        spacing: 6,
        children: [
          for (var i = 0; i < count; i++)
            AnimatedContainer(
              duration: reduceMotion
                  ? Duration.zero
                  : const Duration(milliseconds: 200),
              width: i == index ? 20 : 7,
              height: 7,
              decoration: BoxDecoration(
                color: i == index ? NasehColors.brand500 : palette.line,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
        ],
      ),
    );
  }
}
