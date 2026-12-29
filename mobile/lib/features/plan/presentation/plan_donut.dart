import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/localization/app_language.dart';

/// One slice of a donut: its share in percent and its colour.
typedef DonutSlice = ({int percent, Color color});

/// A ring split into coloured slices, with anything in the middle.
class PlanDonut extends StatelessWidget {
  const PlanDonut({
    super.key,
    required this.slices,
    this.size = 140,
    this.thickness = 16,
    this.center,
  });

  final List<DonutSlice> slices;
  final double size;
  final double thickness;
  final Widget? center;

  @override
  Widget build(BuildContext context) {
    final shown = slices.where((slice) => slice.percent > 0).toList();
    return Semantics(
      image: true,
      label: shown
          .map((slice) => formatPercent(slice.percent))
          .join(tr('، ', ', ')),
      child: SizedBox.square(
        dimension: size,
        child: CustomPaint(
          painter: _DonutPainter(
            slices: shown,
            thickness: thickness,
            track: NasehPalette.of(context).soft,
            directionality: Directionality.of(context),
          ),
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(thickness + 6),
              child: center,
            ),
          ),
        ),
      ),
    );
  }
}

class _DonutPainter extends CustomPainter {
  _DonutPainter({
    required this.slices,
    required this.thickness,
    required this.track,
    required this.directionality,
  });

  final List<DonutSlice> slices;
  final double thickness;
  final Color track;
  final TextDirection directionality;

  static const _gap = 0.035;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(
      thickness / 2,
      thickness / 2,
      size.width - thickness,
      size.height - thickness,
    );
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = thickness;
    canvas.drawArc(rect, 0, math.pi * 2, false, stroke..color = track);
    final total = slices.fold(0, (sum, slice) => sum + slice.percent);
    if (total == 0) return;
    // Slices run clockwise from the top in LTR and the other way in RTL, so
    // the first slice sits where the reader starts.
    final sign = directionality == TextDirection.rtl ? -1.0 : 1.0;
    var start = -math.pi / 2;
    final gap = slices.length > 1 ? _gap : 0.0;
    for (final slice in slices) {
      final sweep = math.pi * 2 * slice.percent / total;
      canvas.drawArc(
        rect,
        start + sign * gap / 2,
        sign * math.max(0, sweep - gap),
        false,
        stroke
          ..color = slice.color
          ..strokeCap = StrokeCap.butt,
      );
      start += sign * sweep;
    }
  }

  @override
  bool shouldRepaint(_DonutPainter old) =>
      old.slices != slices ||
      old.track != track ||
      old.directionality != directionality;
}

/// A legend line: colour, name with a plain hint, share and amount.
class SplitLegendRow extends StatelessWidget {
  const SplitLegendRow({
    super.key,
    required this.color,
    required this.title,
    required this.percent,
    this.note,
    this.amount,
    this.currency = 'EGP',
  });

  final Color color;
  final String title;
  final String? note;
  final int percent;

  /// From the server; null hides the amount.
  final int? amount;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Row(
      spacing: 10,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NasehText(title, style: NasehType.bodyStrong),
              if (note != null)
                NasehText(
                  note!,
                  style: NasehType.caption.copyWith(color: palette.muted),
                ),
            ],
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              formatPercent(percent),
              style: NasehType.bodyStrong.copyWith(color: palette.ink),
            ),
            if (amount != null)
              Text(
                formatMoney(amount!, currency: currency),
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
          ],
        ),
      ],
    );
  }
}
