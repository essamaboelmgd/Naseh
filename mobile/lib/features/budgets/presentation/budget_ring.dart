import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/theme/tokens.g.dart';

const _stroke = 14.0;

/// A circular gauge of how much of a limit is used, with the percent inside.
class BudgetRing extends StatelessWidget {
  const BudgetRing({
    super.key,
    required this.percent,
    required this.color,
    this.size = 148,
  });

  /// Can exceed 100; the ring stops at full.
  final int percent;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'استخدمت ${formatPercent(percent)}',
      excludeSemantics: true,
      child: SizedBox.square(
        dimension: size,
        child: CustomPaint(
          painter: _RingPainter(fraction: percent / 100, color: color),
          child: Center(
            child: Text(
              formatPercent(percent),
              style: NasehTextStyles.numberL.copyWith(color: color),
            ),
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter({required this.fraction, required this.color});

  final double fraction;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(
      _stroke / 2,
      _stroke / 2,
      size.width - _stroke,
      size.height - _stroke,
    );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = _stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      rect,
      0,
      math.pi * 2,
      false,
      paint..color = NasehColors.bgSoft,
    );
    final sweep = math.pi * 2 * fraction.clamp(0.0, 1.0);
    if (sweep > 0) {
      canvas.drawArc(rect, -math.pi / 2, sweep, false, paint..color = color);
    }
  }

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.fraction != fraction || old.color != color;
}
