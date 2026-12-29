import 'package:material_ui/material_ui.dart';

import 'lucide_icons.dart';

export 'lucide_icons.dart';

/// One Lucide icon on its 24×24 grid, as space separated absolute path commands.
class LucideIconData {
  const LucideIconData(this.commands);

  final String commands;

  static final _paths = <String, Path>{};

  Path get path => _paths.putIfAbsent(commands, () => _parse(commands));

  static Path _parse(String commands) {
    final tokens = commands.split(' ');
    final path = Path();
    var index = 0;
    double next() => double.parse(tokens[index++]);
    while (index < tokens.length) {
      switch (tokens[index++]) {
        case 'M':
          path.moveTo(next(), next());
        case 'L':
          path.lineTo(next(), next());
        case 'C':
          path.cubicTo(next(), next(), next(), next(), next(), next());
        case 'Q':
          path.quadraticBezierTo(next(), next(), next(), next());
        case 'A':
          final radius = Radius.elliptical(next(), next());
          final rotation = next();
          final largeArc = next() == 1;
          final clockwise = next() == 1;
          path.arcToPoint(
            Offset(next(), next()),
            radius: radius,
            rotation: rotation,
            largeArc: largeArc,
            clockwise: clockwise,
          );
        case 'Z':
          path.close();
      }
    }
    return path;
  }
}

/// The arrow that leads into a page: it follows the reading direction.
LucideIconData forwardChevron(BuildContext context) =>
    Directionality.of(context) == TextDirection.rtl
    ? Lucide.chevronLeft
    : Lucide.chevronRight;

/// The design's icon set. Strokes are 2 units on the 24 unit grid, as in Figma.
class LucideIcon extends StatelessWidget {
  const LucideIcon(
    this.icon, {
    super.key,
    this.size,
    this.color,
    this.semanticLabel,
  });

  final LucideIconData icon;
  final double? size;
  final Color? color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final side = size ?? theme.size ?? 24;
    return Semantics(
      label: semanticLabel,
      child: SizedBox.square(
        dimension: side,
        child: CustomPaint(
          painter: _LucidePainter(
            icon,
            color ?? theme.color ?? const Color(0xFF000000),
          ),
        ),
      ),
    );
  }
}

class _LucidePainter extends CustomPainter {
  const _LucidePainter(this.icon, this.color);

  final LucideIconData icon;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..scale(size.shortestSide / 24)
      ..drawPath(
        icon.path,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
  }

  @override
  bool shouldRepaint(_LucidePainter old) =>
      old.icon != icon || old.color != color;
}
