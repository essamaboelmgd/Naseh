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
  });

  final List<int> values;
  final Color color;
  final int? slots;
  final bool fromZero;
  final double height;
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
        child: CustomPaint(
          painter: LineChartPainter(
            values: values,
            color: color,
            slots: slots,
            fromZero: fromZero,
            hole: hole,
          ),
        ),
      ),
    );
  }
}

class LineChartPainter extends CustomPainter {
  const LineChartPainter({
    required this.values,
    required this.color,
    required this.slots,
    required this.fromZero,
    required this.hole,
  });

  final Color hole;
  final List<int> values;
  final Color color;
  final int? slots;
  final bool fromZero;

  static const _inset = 4.0;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.isEmpty) return;
    final points = _points(size);

    final line = Path()..moveTo(points.first.dx, points.first.dy);
    for (var i = 1; i < points.length; i++) {
      final from = points[i - 1];
      final to = points[i];
      final middle = (from.dx + to.dx) / 2;
      line.cubicTo(middle, from.dy, middle, to.dy, to.dx, to.dy);
    }
    final area = Path.from(line)
      ..lineTo(points.last.dx, size.height)
      ..lineTo(points.first.dx, size.height)
      ..close();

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
      ..drawCircle(points.last, 5, Paint()..color = hole)
      ..drawCircle(
        points.last,
        5,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5,
      );
  }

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
                  : usableWidth * i / (columns - 1)),
          size.height - _inset - usableHeight * (values[i] - low) / range,
        ),
    ];
  }

  @override
  bool shouldRepaint(LineChartPainter old) =>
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
