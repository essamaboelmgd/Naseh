import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';

/// The brand gradient at a CSS angle (0 is upward, 90 is rightward), the way
/// Figma measures it. The second stop sits at 71.4% in every frame.
class BrandGradientBox extends StatelessWidget {
  const BrandGradientBox({
    super.key,
    required this.angle,
    required this.child,
    this.radius = BorderRadius.zero,
    this.padding = EdgeInsets.zero,
  });

  final double angle;
  final Widget child;
  final BorderRadius radius;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _GradientPainter(angle, radius),
      child: SizedBox(
        width: double.infinity,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

class _GradientPainter extends CustomPainter {
  const _GradientPainter(this.angle, this.radius);

  final double angle;
  final BorderRadius radius;

  @override
  void paint(Canvas canvas, Size size) {
    final radians = angle * math.pi / 180;
    final direction = Offset(math.sin(radians), -math.cos(radians));
    final length =
        (size.width * direction.dx).abs() + (size.height * direction.dy).abs();
    final centre = size.center(Offset.zero);
    final shader = ui.Gradient.linear(
      centre - direction * (length / 2),
      centre + direction * (length / 2),
      NasehColors.gradientBrand,
      const [0, 0.714],
    );
    final rect = Offset.zero & size;
    canvas.drawRRect(radius.toRRect(rect), Paint()..shader = shader);
  }

  @override
  bool shouldRepaint(_GradientPainter old) =>
      old.angle != angle || old.radius != radius;
}
