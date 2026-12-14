import 'package:intl/intl.dart' show DateFormat, NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/line_chart.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';

final _shortDate = DateFormat('d MMM', 'ar_EG');
final _count = NumberFormat.decimalPattern('ar_EG');

class SpendingHero extends StatelessWidget {
  const SpendingHero({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final period = dashboard.period;
    final start = _shortDate.format(period.start.toLocal());

    return Semantics(
      container: true,
      label: 'صرفك الشهر ده',
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: NasehColors.brand500,
          borderRadius: BorderRadius.circular(NasehRadius.lg),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'صرفت من $start',
              style: NasehTextStyles.captionMedium.copyWith(
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
            const SizedBox(height: 6),
            MoneyText(
              dashboard.spending.total,
              currency: dashboard.currency,
              style: NasehTextStyles.numberXl,
              color: Colors.white,
            ),
            const SizedBox(height: 6),
            _Change(percent: dashboard.spending.changePercent),
            const SizedBox(height: 20),
            LineChart(
              values: [for (final day in dashboard.daily) day.spending],
              slots: period.days,
              color: Colors.white,
              height: 96,
              semanticLabel: 'الصرف اليومي من $start',
            ),
            const SizedBox(height: 8),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _axisLabel(start),
                  _axisLabel(_shortDate.format(period.end.toLocal())),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _axisLabel(String text) => Text(
    text,
    style: NasehTextStyles.micro.copyWith(
      color: Colors.white.withValues(alpha: 0.7),
    ),
  );
}

class _Change extends StatelessWidget {
  const _Change({required this.percent});

  final int? percent;

  @override
  Widget build(BuildContext context) {
    final style = NasehTextStyles.caption.copyWith(
      color: Colors.white.withValues(alpha: 0.85),
    );
    final value = percent;
    if (value == null) return Text('أول شهر بنقارنه', style: style);
    if (value == 0) {
      return Text('زي الشهر اللي فات بالظبط', style: style);
    }
    final up = value > 0;
    return Row(
      children: [
        Icon(
          up ? Icons.arrow_outward : Icons.south_west,
          size: 16,
          color: Colors.white,
        ),
        const SizedBox(width: 4),
        Expanded(
          child: Text(
            '${up ? 'أكتر' : 'أقل'} بـ${_count.format(value.abs())}٪ من نفس الوقت الشهر اللي فات',
            style: style,
          ),
        ),
      ],
    );
  }
}
