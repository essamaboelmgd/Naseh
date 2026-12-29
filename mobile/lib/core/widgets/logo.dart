import 'package:material_ui/material_ui.dart';

import '../theme/naseh_palette.dart';
import '../theme/tokens.g.dart';
import '../localization/app_language.dart';

/// The «ن» drawn as a check mark, on the brand gradient.
class LogoMark extends StatelessWidget {
  const LogoMark({super.key, this.size = 36, this.onBrand = false});

  final double size;

  /// A white tile with a green check, for sitting on the brand gradient.
  final bool onBrand;

  @override
  Widget build(BuildContext context) {
    final mark = SizedBox.square(
      dimension: size,
      child: CustomPaint(painter: _MarkPainter(onBrand: onBrand)),
    );
    if (!onBrand) return mark;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size / 4),
        boxShadow: const [
          BoxShadow(
            color: Color(0x1A000000),
            blurRadius: 2.8,
            offset: Offset(0, 1.867),
          ),
        ],
      ),
      child: mark,
    );
  }
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter({required this.onBrand});

  final bool onBrand;

  @override
  void paint(Canvas canvas, Size size) {
    final scale = size.width / 120;
    canvas.scale(scale);
    const bounds = Rect.fromLTWH(0, 0, 120, 120);

    canvas.drawRRect(
      RRect.fromRectAndRadius(bounds, const Radius.circular(30)),
      Paint()
        ..shader = onBrand
            ? null
            : const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: NasehColors.gradientBrand,
              ).createShader(bounds)
        ..color = Colors.white,
    );

    final check = Path()
      ..moveTo(28, 62)
      ..cubicTo(30.67, 80.67, 39.67, 90, 55, 90)
      ..cubicTo(69, 90, 82, 72, 94, 36);
    canvas.drawPath(
      check,
      Paint()
        ..color = onBrand ? NasehColors.brand500 : Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 12
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(
      const Offset(52, 44),
      9,
      Paint()..color = NasehColors.accent500,
    );
  }

  @override
  bool shouldRepaint(_MarkPainter oldDelegate) =>
      oldDelegate.onBrand != onBrand;
}

class Logo extends StatelessWidget {
  const Logo({super.key, this.size = 36, this.color});

  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        LogoMark(size: size),
        SizedBox(width: size * 0.28),
        Text(
          tr('ناصح', 'Naseh'),
          style: TextStyle(
            fontFamily: NasehFonts.wordmark,
            fontWeight: FontWeight.w700,
            fontSize: size * 0.72,
            height: 1,
            color: color ?? NasehPalette.of(context).ink,
          ),
        ),
      ],
    );
  }
}
