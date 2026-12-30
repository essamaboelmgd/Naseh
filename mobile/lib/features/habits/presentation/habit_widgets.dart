import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';

/// A round meter filled to [percent]; [child] sits in the middle.
class HabitRing extends StatelessWidget {
  const HabitRing({
    super.key,
    required this.percent,
    required this.size,
    required this.color,
    required this.child,
    this.stroke = 4,
  });

  final int? percent;
  final double size;
  final double stroke;
  final Color color;
  final Widget child;

  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _RingPainter(percent ?? 0, color, stroke),
    child: SizedBox.square(
      dimension: size,
      child: Padding(
        padding: EdgeInsets.all(stroke + 3),
        child: Center(
          child: FittedBox(fit: BoxFit.scaleDown, child: child),
        ),
      ),
    ),
  );
}

class _RingPainter extends CustomPainter {
  const _RingPainter(this.percent, this.color, this.stroke);

  final int percent;
  final Color color;
  final double stroke;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(stroke / 2);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round
      ..color = color.withValues(alpha: 0.22);
    canvas.drawOval(rect, paint);
    if (percent <= 0) return;
    canvas.drawArc(
      rect,
      -math.pi / 2,
      2 * math.pi * percent / 100,
      false,
      paint..color = color,
    );
  }

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.percent != percent || old.color != color;
}

/// A thin bar; an unknown or zero percent stays empty.
class HabitBar extends StatelessWidget {
  const HabitBar({super.key, required this.percent});

  final int? percent;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(NasehRadius.pill),
    child: ColoredBox(
      color: NasehPalette.of(context).soft,
      child: SizedBox(
        height: 8,
        width: double.infinity,
        child: FractionallySizedBox(
          alignment: AlignmentDirectional.centerStart,
          widthFactor: (percent ?? 0) / 100,
          child: const ColoredBox(color: NasehColors.brand500),
        ),
      ),
    ),
  );
}
