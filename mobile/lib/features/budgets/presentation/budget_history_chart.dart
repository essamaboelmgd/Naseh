import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';

const _height = 120.0;
const _barWidth = 45.0;
const _emptyBar = 4.0;

/// Room left above the limit line, as a multiple of the limit.
const _headroom = 1.5;

final _month = DateFormat('MMMM', 'ar_EG');
final _day = DateFormat('d/M', 'ar_EG');

/// One bar per period, oldest first, against a dashed line at the limit.
class BudgetHistoryChart extends StatelessWidget {
  const BudgetHistoryChart({
    super.key,
    required this.history,
    required this.limit,
    required this.period,
  });

  final List<BudgetPeriodPoint> history;
  final int limit;
  final BudgetPeriod period;

  String _label(BudgetPeriodPoint point) => period == BudgetPeriod.weekly
      ? _day.format(point.start)
      : _month.format(point.end.subtract(const Duration(days: 1)));

  @override
  Widget build(BuildContext context) {
    final ceiling = history.fold<double>(
      limit * _headroom,
      (max, point) => point.spent > max ? point.spent.toDouble() : max,
    );
    final unit = ceiling == 0 ? 0.0 : _height / ceiling;
    return Column(
      spacing: 12,
      children: [
        SizedBox(
          height: _height,
          child: CustomPaint(
            foregroundPainter: _LimitLine(fromBottom: limit * unit),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 8,
              children: [
                for (final point in history)
                  Expanded(
                    child: Center(
                      heightFactor: 1,
                      child: Container(
                        width: _barWidth,
                        height: (point.spent * unit).clamp(_emptyBar, _height),
                        decoration: BoxDecoration(
                          color: point.spent == 0
                              ? context.tone(NasehColors.brand50)
                              : point.isOver
                              ? NasehColors.warning500
                              : NasehColors.brand500,
                          borderRadius: BorderRadius.circular(
                            NasehShape.buttonS,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        Row(
          spacing: 8,
          children: [
            for (final point in history)
              Expanded(
                child: Text(
                  _label(point),
                  maxLines: 1,
                  textAlign: TextAlign.center,
                  style: NasehType.micro.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

class _LimitLine extends CustomPainter {
  const _LimitLine({required this.fromBottom});

  final double fromBottom;

  @override
  void paint(Canvas canvas, Size size) {
    final y = size.height - fromBottom;
    final paint = Paint()
      ..color = NasehColors.danger500.withValues(alpha: 0.6)
      ..strokeWidth = 1;
    for (var x = 0.0; x < size.width; x += 8) {
      canvas.drawLine(Offset(x, y), Offset(x + 4, y), paint);
    }
  }

  @override
  bool shouldRepaint(_LimitLine old) => old.fromBottom != fromBottom;
}
