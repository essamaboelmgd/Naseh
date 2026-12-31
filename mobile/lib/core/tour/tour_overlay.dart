import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../format/format.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import '../widgets/naseh_button.dart';
import 'tour_step.dart';
import '../localization/app_language.dart';

const _scrim = Color(0xC4090D12);
const _holePadding = 8.0;
const _cardGap = 16.0;
const _stepDuration = Duration(milliseconds: 280);
const _retryEvery = Duration(milliseconds: 120);
const _retryLimit = 10;

/// A dimmed scrim with a cut-out around [step]'s anchor and a card that says
/// what it is. Tapping the scrim does nothing; the buttons drive the tour.
class TourOverlay extends StatefulWidget {
  const TourOverlay({
    super.key,
    required this.step,
    required this.index,
    required this.count,
    required this.onNext,
    required this.onBack,
    required this.onSkip,
  });

  final TourStep step;
  final int index;
  final int count;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onSkip;

  @override
  State<TourOverlay> createState() => _TourOverlayState();
}

class _TourOverlayState extends State<TourOverlay> with WidgetsBindingObserver {
  Rect? _target;
  bool _resolved = false;
  Timer? _retry;
  var _attempts = 0;
  var _scrolled = false;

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
    if (oldWidget.step != widget.step) {
      _resolved = false;
      _locateAfterFrame();
    }
  }

  @override
  void didChangeMetrics() => _locateAfterFrame();

  @override
  void dispose() {
    _retry?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _locateAfterFrame({bool keepScroll = false}) {
    _retry?.cancel();
    _attempts = 0;
    if (!keepScroll) _scrolled = false;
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

  /// Whether the target's page is still sliding in or out, when its place on
  /// screen is not final yet.
  bool _isMoving(BuildContext anchor) {
    final route = ModalRoute.of(anchor);
    return (route?.animation?.isAnimating ?? false) ||
        (route?.secondaryAnimation?.isAnimating ?? false);
  }

  void _locate(TourStep step) {
    if (step.anchor == null) return _settle(null);
    final anchor = step.anchor!.currentContext;
    final rect = anchor == null ? null : _measure(anchor);
    if (anchor == null || rect == null || _isMoving(anchor)) {
      return _retryLater(step);
    }
    final screen = Offset.zero & MediaQuery.sizeOf(context);
    final visible =
        screen.contains(rect.topLeft) && screen.contains(rect.bottomRight);
    if (!visible && !_scrolled) {
      _scrolled = true;
      Scrollable.ensureVisible(anchor, alignment: 0.3, duration: Duration.zero);
      return _locateAfterFrame(keepScroll: true);
    }
    _settle(rect);
  }

  /// The target may still be building (a new tab, data on its way): look again
  /// for a moment, then explain the step in a centred card instead.
  void _retryLater(TourStep step) {
    if (_attempts >= _retryLimit) return _settle(null);
    _attempts++;
    _retry = Timer(_retryEvery, () {
      if (mounted && step == widget.step) _locate(step);
    });
  }

  void _settle(Rect? rect) => setState(() {
    _target = rect;
    _resolved = true;
  });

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
        if (_resolved)
          CustomSingleChildLayout(
            delegate: _CardLayout(target: target),
            child: _TourCard(
              step: widget.step,
              index: widget.index,
              count: widget.count,
              isLast: _isLast,
              onNext: widget.onNext,
              onBack: widget.onBack,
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
/// Without a target it sits in the middle of the screen.
class _CardLayout extends SingleChildLayoutDelegate {
  const _CardLayout({required this.target});

  final Rect? target;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints.tightFor(width: constraints.maxWidth - 40);

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final dx = (size.width - childSize.width) / 2;
    final hole = target;
    if (hole == null) return Offset(dx, (size.height - childSize.height) / 2);
    final padded = hole.inflate(_holePadding);
    final below = padded.bottom + _cardGap;
    final above = padded.top - _cardGap - childSize.height;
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
    required this.onNext,
    required this.onBack,
    required this.onSkip,
  });

  final TourStep step;
  final int index;
  final int count;
  final bool isLast;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onSkip;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return Semantics(
      container: true,
      explicitChildNodes: true,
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
              Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: NasehText(
                        '${formatCount(index + 1)} / ${formatCount(count)}',
                        textDirection: TextDirection.ltr,
                        style: NasehType.captionMedium.copyWith(
                          color: palette.muted,
                        ),
                      ),
                    ),
                  ),
                  if (!isLast)
                    Semantics(
                      button: true,
                      label: nasehTranslate(context, 'تخطّي'),
                      child: InkWell(
                        onTap: onSkip,
                        borderRadius: BorderRadius.circular(8),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          child: NasehText(
                            'تخطّي',
                            style: NasehType.captionMedium.copyWith(
                              color: palette.muted,
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              _Progress(value: (index + 1) / count, reduceMotion: reduceMotion),
              const SizedBox(height: 4),
              NasehText(
                step.title,
                style: NasehType.h3.copyWith(color: palette.ink),
              ),
              NasehText(
                step.body,
                style: NasehType.body.copyWith(color: palette.muted),
              ),
              const SizedBox(height: 4),
              Row(
                spacing: 8,
                children: [
                  if (index > 0)
                    Expanded(
                      child: Semantics(
                        container: true,
                        button: true,
                        label: nasehTranslate(context, 'السابق'),
                        onTap: onBack,
                        child: ExcludeSemantics(
                          child: NasehButton(
                            label: 'السابق',
                            variant: NasehButtonVariant.soft,
                            size: NasehButtonSize.medium,
                            onPressed: onBack,
                          ),
                        ),
                      ),
                    ),
                  Expanded(
                    flex: 2,
                    child: Semantics(
                      container: true,
                      button: true,
                      label: isLast
                          ? tr('يلّا نبدأ', 'Let\'s go')
                          : tr('التالي', 'Next'),
                      onTap: onNext,
                      child: ExcludeSemantics(
                        child: NasehButton(
                          label: isLast
                              ? tr('يلّا نبدأ', 'Let\'s go')
                              : tr('التالي', 'Next'),
                          variant: NasehButtonVariant.brand,
                          size: NasehButtonSize.medium,
                          onPressed: onNext,
                        ),
                      ),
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

class _Progress extends StatelessWidget {
  const _Progress({required this.value, required this.reduceMotion});

  final double value;
  final bool reduceMotion;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(4),
      child: SizedBox(
        height: 6,
        child: TweenAnimationBuilder<double>(
          tween: Tween(end: value),
          duration: reduceMotion
              ? Duration.zero
              : const Duration(milliseconds: 240),
          builder: (context, fraction, _) => LinearProgressIndicator(
            value: fraction,
            minHeight: 6,
            backgroundColor: palette.line,
            valueColor: const AlwaysStoppedAnimation(NasehColors.brand500),
          ),
        ),
      ),
    );
  }
}
