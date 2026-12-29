import 'package:material_ui/material_ui.dart';

/// A filled line over [values], drawn left to right. [slots] reserves room
/// for days that have not happened yet, so the line stops where the data does.
class LineChart extends StatelessWidget {
  const LineChart({
    super.key,
    required this.values,
    required this.color,
    this.slots,
    this.fromZero = true,
    this.height = 100,
    this.semanticLabel,
    this.hole = Colors.white,
    this.reverse = false,
    this.projectedFrom,
    this.selectedIndex,
    this.onSelected,
    this.onSelectionEnd,
    this.tooltipBuilder,
  });

  /// Builds the popup shown over the selected point.
  final Widget Function(BuildContext context, int index)? tooltipBuilder;

  final List<int> values;
  final Color color;
  final int? slots;
  final bool fromZero;
  final double height;
  final bool reverse;

  /// Values from this index on are expected, not real: they are dashed and unfilled.
  final int? projectedFrom;
  final int? selectedIndex;
  final ValueChanged<int>? onSelected;
  final VoidCallback? onSelectionEnd;
  final String? semanticLabel;

  /// Fills the ring that marks the latest value.
  final Color hole;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: semanticLabel,
      image: true,
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: LayoutBuilder(
          builder: (context, constraints) {
            void select(Offset position) {
              if (values.isEmpty || constraints.maxWidth <= 8) return;
              final fraction = ((position.dx - 4) / (constraints.maxWidth - 8))
                  .clamp(0.0, 1.0);
              final index =
                  ((reverse ? 1 - fraction : fraction) *
                          ((slots ?? values.length).clamp(
                                values.length,
                                1 << 20,
                              ) -
                              1))
                      .round()
                      .clamp(0, values.length - 1);
              onSelected?.call(index);
            }

            final painter = LineChartPainter(
              values: values,
              color: color,
              slots: slots,
              fromZero: fromZero,
              hole: hole,
              reverse: reverse,
              projectedFrom: projectedFrom,
              selectedIndex: selectedIndex,
            );
            final index = selectedIndex;
            final tooltip = index == null || values.isEmpty
                ? null
                : tooltipBuilder?.call(context, index);
            return Listener(
              behavior: HitTestBehavior.opaque,
              onPointerDown: onSelected == null
                  ? null
                  : (event) => select(event.localPosition),
              onPointerMove: onSelected == null
                  ? null
                  : (event) => select(event.localPosition),
              onPointerUp: onSelectionEnd == null
                  ? null
                  : (_) => onSelectionEnd!(),
              onPointerCancel: onSelectionEnd == null
                  ? null
                  : (_) => onSelectionEnd!(),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Positioned.fill(child: CustomPaint(painter: painter)),
                  if (tooltip != null && index != null)
                    Positioned.fill(
                      child: IgnorePointer(
                        child: CustomSingleChildLayout(
                          delegate: _TooltipLayout(
                            painter.pointAt(
                              Size(constraints.maxWidth, height),
                              index,
                            ),
                          ),
                          child: tooltip,
                        ),
                      ),
                    ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Puts the popup above its point, or below when there is no room above,
/// and keeps it inside the chart's width.
class _TooltipLayout extends SingleChildLayoutDelegate {
  const _TooltipLayout(this.point);

  final Offset point;

  static const _gap = 12.0;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints(maxWidth: constraints.maxWidth);

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final maxLeft = (size.width - childSize.width).clamp(0.0, double.infinity);
    final left = (point.dx - childSize.width / 2).clamp(0.0, maxLeft);
    final above = point.dy - _gap - childSize.height;
    final top = above >= -childSize.height / 2 ? above : point.dy + _gap;
    return Offset(left, top);
  }

  @override
  bool shouldRelayout(_TooltipLayout old) => old.point != point;
}

class LineChartPainter extends CustomPainter {
  const LineChartPainter({
    required this.values,
    required this.color,
    required this.slots,
    required this.fromZero,
    required this.hole,
    this.reverse = false,
    this.projectedFrom,
    this.selectedIndex,
  });

  final Color hole;
  final List<int> values;
  final Color color;
  final int? slots;
  final bool fromZero;

  final bool reverse;
  final int? projectedFrom;
  final int? selectedIndex;

  static const _inset = 4.0;
  static const _dash = 5.0;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.isEmpty) return;
    final points = _points(size);
    final realCount = (projectedFrom ?? points.length).clamp(1, points.length);
    final real = points.sublist(0, realCount);
    final marker = selectedIndex == null
        ? real.last
        : points[selectedIndex!.clamp(0, points.length - 1)];

    final line = _curve(real);
    final area = Path.from(line)
      ..lineTo(real.last.dx, size.height)
      ..lineTo(real.first.dx, size.height)
      ..close();
    if (realCount < points.length) {
      _drawDashed(canvas, _curve(points.sublist(realCount - 1)));
    }

    canvas
      ..drawPath(
        area,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [color.withValues(alpha: 0.28), color.withValues(alpha: 0)],
          ).createShader(Offset.zero & size),
      )
      ..drawPath(
        line,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      )
      ..drawCircle(marker, 5, Paint()..color = hole)
      ..drawCircle(
        marker,
        5,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5,
      );
  }

  Path _curve(List<Offset> points) {
    final line = Path()..moveTo(points.first.dx, points.first.dy);
    for (var i = 1; i < points.length; i++) {
      final from = points[i - 1];
      final to = points[i];
      final middle = (from.dx + to.dx) / 2;
      line.cubicTo(middle, from.dy, middle, to.dy, to.dx, to.dy);
    }
    return line;
  }

  void _drawDashed(Canvas canvas, Path path) {
    final paint = Paint()
      ..color = color.withValues(alpha: 0.6)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    for (final metric in path.computeMetrics()) {
      for (var at = 0.0; at < metric.length; at += _dash * 2) {
        canvas.drawPath(metric.extractPath(at, at + _dash), paint);
      }
    }
  }

  /// Where the point for [index] sits in a chart of [size].
  Offset pointAt(Size size, int index) =>
      _points(size)[index.clamp(0, values.length - 1)];

  List<Offset> _points(Size size) {
    final low = fromZero ? 0 : values.reduce((a, b) => a < b ? a : b);
    final high = values.reduce((a, b) => a > b ? a : b);
    final range = (high - low) == 0 ? 1 : high - low;
    final columns = (slots ?? values.length).clamp(values.length, 1 << 20);
    final usableWidth = size.width - _inset * 2;
    final usableHeight = size.height - _inset * 2;

    return [
      for (var i = 0; i < values.length; i++)
        Offset(
          _inset +
              (columns <= 1
                  ? usableWidth / 2
                  : usableWidth *
                        (reverse ? columns - 1 - i : i) /
                        (columns - 1)),
          size.height - _inset - usableHeight * (values[i] - low) / range,
        ),
    ];
  }

  @override
  bool shouldRepaint(LineChartPainter old) =>
      old.reverse != reverse ||
      old.projectedFrom != projectedFrom ||
      old.selectedIndex != selectedIndex ||
      old.color != color ||
      old.hole != hole ||
      old.slots != slots ||
      old.fromZero != fromZero ||
      !_sameValues(old.values, values);

  bool _sameValues(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}
