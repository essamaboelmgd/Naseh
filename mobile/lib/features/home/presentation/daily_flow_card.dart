import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import 'flow_colors.dart';

/// What happened on one day of the month.
class DayFlow {
  const DayFlow({
    required this.date,
    required this.income,
    required this.spending,
    required this.net,
  });

  final String date;
  final int income;
  final int spending;
  final int net;
}

/// The day-by-day figures, taken from the server and, for an older server that
/// sends only running totals, from the change since the day before.
List<DayFlow> dayFlows(List<DailyTotal> daily) => [
  for (var i = 0; i < daily.length; i++)
    () {
      final day = daily[i];
      final before = i == 0 ? null : daily[i - 1];
      final income = day.dayIncome ?? day.income - (before?.income ?? 0);
      final spending =
          day.daySpending ?? day.spending - (before?.spending ?? 0);
      return DayFlow(
        date: day.date,
        income: income,
        spending: spending,
        net: day.dayNet ?? income - spending,
      );
    }(),
];

/// Income and spending running totals of the month, with the touched day's
/// date, income, spending and net underneath. Time always runs left to right.
class DailyFlowCard extends StatefulWidget {
  const DailyFlowCard({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  State<DailyFlowCard> createState() => _DailyFlowCardState();
}

class _DailyFlowCardState extends State<DailyFlowCard> {
  int? _selected;

  @override
  Widget build(BuildContext context) {
    final daily = widget.dashboard.daily;
    if (daily.isEmpty) return const SizedBox.shrink();
    final colors = FlowColors.of(context);
    final palette = NasehPalette.of(context);
    final flows = dayFlows(daily);
    final index = (_selected ?? daily.length - 1).clamp(0, daily.length - 1);
    final flow = flows[index];
    final locale = Localizations.localeOf(context).languageCode;
    final axis = DateFormat('d MMM', locale);
    final full = DateFormat('d MMMM', locale);
    final currency = widget.dashboard.currency;
    final incomeSeries = [for (final day in daily) day.income];
    final spendingSeries = [for (final day in daily) day.spending];

    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          NasehText('الدخل والصرف يوم بيوم', style: NasehType.h3),
          Row(
            spacing: 16,
            children: [
              _Legend(
                color: colors.income,
                icon: Lucide.arrowDown,
                label: 'الدخل',
              ),
              _Legend(
                color: colors.spending,
                icon: Lucide.arrowUp,
                label: 'الصرف',
              ),
            ],
          ),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Column(
              spacing: 6,
              children: [
                Semantics(
                  label:
                      '${nasehTranslate(context, 'الدخل والصرف يوم بيوم')} · ${full.format(DateTime.parse(flow.date))}',
                  image: true,
                  child: SizedBox(
                    height: 140,
                    width: double.infinity,
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        void select(Offset position) {
                          if (constraints.maxWidth <= 16) return;
                          final fraction =
                              ((position.dx - _FlowPainter.inset) /
                                      (constraints.maxWidth -
                                          _FlowPainter.inset * 2))
                                  .clamp(0.0, 1.0);
                          setState(
                            () => _selected = (fraction * (daily.length - 1))
                                .round(),
                          );
                        }

                        return GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTapDown: (d) => select(d.localPosition),
                          onHorizontalDragUpdate: (d) =>
                              select(d.localPosition),
                          child: CustomPaint(
                            painter: _FlowPainter(
                              income: incomeSeries,
                              spending: spendingSeries,
                              incomeColor: colors.income,
                              spendingColor: colors.spending,
                              gridColor: palette.line,
                              hole: palette.surface,
                              selected: index,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      axis.format(DateTime.parse(daily.first.date)),
                      style: NasehType.micro.copyWith(color: palette.muted),
                    ),
                    Text(
                      axis.format(DateTime.parse(daily.last.date)),
                      style: NasehType.micro.copyWith(color: palette.muted),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Semantics(
            liveRegion: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                Text(
                  full.format(DateTime.parse(flow.date)),
                  style: NasehType.captionMedium,
                ),
                Row(
                  spacing: 8,
                  children: [
                    Expanded(
                      child: _Figure(
                        label: 'الدخل',
                        icon: Lucide.arrowDown,
                        color: colors.income,
                        amount: flow.income,
                        currency: currency,
                      ),
                    ),
                    Expanded(
                      child: _Figure(
                        label: 'الصرف',
                        icon: Lucide.arrowUp,
                        color: colors.spending,
                        amount: flow.spending,
                        currency: currency,
                      ),
                    ),
                    Expanded(
                      child: _Figure(
                        label: 'الصافي',
                        icon: flow.net < 0 ? Lucide.arrowDown : Lucide.arrowUp,
                        color: colors.net(flow.net),
                        amount: flow.net,
                        signed: true,
                        currency: currency,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.icon, required this.label});

  final Color color;
  final LucideIconData icon;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    spacing: 4,
    children: [
      LucideIcon(icon, size: 14, color: color),
      NasehText(label, style: NasehType.captionMedium.copyWith(color: color)),
    ],
  );
}

class _Figure extends StatelessWidget {
  const _Figure({
    required this.label,
    required this.icon,
    required this.color,
    required this.amount,
    required this.currency,
    this.signed = false,
  });

  final String label;
  final LucideIconData icon;
  final Color color;
  final int amount;
  final String currency;
  final bool signed;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 2,
    children: [
      Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          LucideIcon(icon, size: 12, color: color),
          NasehText(
            label,
            style: NasehType.captionMedium.copyWith(color: color),
          ),
        ],
      ),
      FlowMoney(
        piastres: amount,
        currency: currency,
        signed: signed,
        style: NasehType.bodyStrong.copyWith(color: color),
      ),
    ],
  );
}

class _FlowPainter extends CustomPainter {
  const _FlowPainter({
    required this.income,
    required this.spending,
    required this.incomeColor,
    required this.spendingColor,
    required this.gridColor,
    required this.hole,
    required this.selected,
  });

  final List<int> income;
  final List<int> spending;
  final Color incomeColor;
  final Color spendingColor;
  final Color gridColor;
  final Color hole;
  final int selected;

  static const inset = 8.0;

  @override
  void paint(Canvas canvas, Size size) {
    final high = [...income, ...spending].fold<int>(1, (a, b) => a > b ? a : b);
    final columns = income.length;
    double x(int i) => columns <= 1
        ? size.width / 2
        : inset + (size.width - inset * 2) * i / (columns - 1);
    double y(int value) =>
        size.height - inset - (size.height - inset * 2) * value / high;

    final grid = Paint()
      ..color = gridColor
      ..strokeWidth = 1;
    for (final fraction in [0.25, 0.5, 0.75]) {
      canvas.drawLine(
        Offset(inset, size.height * fraction),
        Offset(size.width - inset, size.height * fraction),
        grid,
      );
    }
    canvas.drawLine(
      Offset(x(selected), 0),
      Offset(x(selected), size.height),
      Paint()
        ..color = gridColor
        ..strokeWidth = 1.5,
    );
    for (final (values, color) in [
      (spending, spendingColor),
      (income, incomeColor),
    ]) {
      final line = Path()..moveTo(x(0), y(values.first));
      for (var i = 1; i < columns; i++) {
        line.lineTo(x(i), y(values[i]));
      }
      canvas
        ..drawPath(
          line,
          Paint()
            ..color = color
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2.5
            ..strokeCap = StrokeCap.round
            ..strokeJoin = StrokeJoin.round,
        )
        ..drawCircle(
          Offset(x(selected), y(values[selected])),
          5,
          Paint()..color = hole,
        )
        ..drawCircle(
          Offset(x(selected), y(values[selected])),
          5,
          Paint()
            ..color = color
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2.5,
        );
    }
  }

  @override
  bool shouldRepaint(_FlowPainter old) =>
      old.selected != selected ||
      old.incomeColor != incomeColor ||
      old.spendingColor != spendingColor ||
      old.gridColor != gridColor ||
      old.hole != hole ||
      old.income != income ||
      old.spending != spending;
}
