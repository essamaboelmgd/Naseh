import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/data/finance_models.dart';

import 'hero_parts.dart';

/// The month the salary period mostly falls in.
DateTime periodMonth(Period period) =>
    period.start.add(Duration(days: period.days ~/ 2)).toLocal();

enum _Figure { overview, spending, income }

/// The green top of the home screen: who, which figure, and its month so far.
class HomeHero extends StatefulWidget {
  const HomeHero({
    super.key,
    required this.name,
    required this.dashboard,
    this.streak,
  });

  final String? name;
  final Dashboard? dashboard;
  final int? streak;

  /// How far the sheet below slides up over the gradient.
  static const overlap = 28.0;

  @override
  State<HomeHero> createState() => _HomeHeroState();
}

class _HomeHeroState extends State<HomeHero> {
  var _figure = _Figure.overview;

  @override
  Widget build(BuildContext context) {
    final dashboard = widget.dashboard;
    return Container(
      padding: EdgeInsets.fromLTRB(
        20,
        MediaQuery.paddingOf(context).top + 14,
        20,
        48 + HomeHero.overlap,
      ),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment(-1.34, -0.55),
          end: Alignment(1.34, 0.55),
          colors: [NasehColors.brand400, NasehColors.brand500],
          stops: [0, 0.714],
        ),
      ),
      child: Column(
        spacing: 14,
        children: [
          SizedBox(
            height: 100,
            child: _TopRow(name: widget.name, streak: widget.streak),
          ),
          HeroTabRow(
            key: AppTourAnchors.heroTabs,
            tabs: [
              HeroTab(
                'نظرة عامة',
                () => setState(() => _figure = _Figure.overview),
                active: _figure == _Figure.overview,
              ),
              HeroTab(
                'الصرف',
                () => setState(() => _figure = _Figure.spending),
                active: _figure == _Figure.spending,
              ),
              HeroTab(
                'الدخل',
                () => setState(() => _figure = _Figure.income),
                active: _figure == _Figure.income,
              ),
              HeroTab(
                'صافي الثروة',
                () => context.push('/planning/net-worth'),
                key: AppTourAnchors.netWorth,
              ),
              HeroTab('المدفوعات', () => context.push('/planning/obligations')),
            ],
          ),
          if (dashboard != null) _Month(dashboard: dashboard, figure: _figure),
        ],
      ),
    );
  }
}

class _TopRow extends StatelessWidget {
  const _TopRow({required this.name, this.streak});

  final String? name;
  final int? streak;

  @override
  Widget build(BuildContext context) {
    final initial = name?.trim().characters.firstOrNull;
    return Row(
      children: [
        Semantics(
          button: true,
          label: nasehTranslate(context, 'الإعدادات'),
          excludeSemantics: true,
          child: Material(
            color: const Color(0x38FFFFFF),
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => context.push('/settings'),
              child: SizedBox.square(
                dimension: 40,
                child: Center(
                  child: initial == null
                      ? const LucideIcon(Lucide.user, color: Colors.white)
                      : Text(
                          initial,
                          style: NasehType.h3.copyWith(color: Colors.white),
                        ),
                ),
              ),
            ),
          ),
        ),
        const Spacer(),
        GlassPill(
          onTap: () => context.push('/daily-review'),
          children: [
            const LucideIcon(Lucide.fire, size: 14, color: Colors.white),
            GlassLabel(
              streak == null
                  ? '—'
                  : tr(
                      '$streak يوم',
                      '$streak ${streak == 1 ? 'day' : 'days'}',
                    ),
            ),
          ],
        ),
        const SizedBox(width: 8),
        NasehIconButton(
          key: AppTourAnchors.bell,
          icon: Lucide.bell,
          tooltip: 'التنبيهات',
          style: NasehIconStyle.onBrand,
          onPressed: () => context.push('/notifications'),
        ),
      ],
    );
  }
}

class _Month extends StatefulWidget {
  const _Month({required this.dashboard, required this.figure});

  final Dashboard dashboard;
  final _Figure figure;

  @override
  State<_Month> createState() => _MonthState();
}

class _MonthState extends State<_Month> {
  int? _selected;

  @override
  Widget build(BuildContext context) {
    final dashboard = widget.dashboard;
    final overview = widget.figure == _Figure.overview;
    final spending = widget.figure == _Figure.spending;
    final comparison = spending ? dashboard.spending : dashboard.income;
    final title = overview
        ? tr('صافي الشهر ده', 'Net this month')
        : spending
        ? tr('صرفك الشهر ده', 'Your spending this month')
        : tr('دخلك الشهر ده', 'Your income this month');
    final locale = Localizations.localeOf(context).languageCode;
    final axisDate = DateFormat('d MMMM', locale);
    final daily = dashboard.daily;
    final start = daily.isEmpty
        ? axisDate.format(dashboard.period.start.toLocal())
        : axisDate.format(DateTime.parse(daily.first.date));
    final selected = _selected != null && _selected! < daily.length
        ? _selected
        : null;

    return Column(
      spacing: 14,
      children: [
        InkWell(
          onTap: () async {
            final today = DateUtils.dateOnly(DateTime.now());
            final range = await showDateRangePicker(
              context: context,
              firstDate: DateTime(2000),
              lastDate: today,
            );
            if (range == null || !context.mounted) return;
            final end = DateTime(
              range.end.year,
              range.end.month,
              range.end.day + 1,
            );
            await context.push(
              Uri(
                path: '/transactions',
                queryParameters: {
                  'from': range.start.toIso8601String(),
                  'to': end.toIso8601String(),
                },
              ).toString(),
            );
          },
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 6,
            children: [
              NasehText(
                title,
                style: NasehType.bodyStrong.copyWith(color: Colors.white),
              ),
              const LucideIcon(
                Lucide.chevronDown,
                size: 16,
                color: Colors.white,
              ),
            ],
          ),
        ),
        HeroAmount(
          key: AppTourAnchors.heroAmount,
          piastres: overview ? dashboard.netTotal : comparison.total,
          currency: dashboard.currency,
        ),
        if (overview)
          _Flows(dashboard: dashboard)
        else
          _Change(
            percent: comparison.changePercent,
            month: periodMonth(dashboard.period),
          ),
        LineChart(
          values: [
            for (final day in daily)
              overview
                  ? day.income - day.spending
                  : spending
                  ? day.spending
                  : day.income,
          ],
          color: Colors.white,
          fromZero: !overview,
          hole: NasehColors.brand500,
          height: 84,
          semanticLabel: '${nasehTranslate(context, title)} · $start',
          selectedIndex: selected,
          onSelected: (index) => setState(() => _selected = index),
          onSelectionEnd: () => setState(() => _selected = null),
          tooltipBuilder: (context, index) => _DayTooltip(
            day: daily[index],
            date: axisDate.format(DateTime.parse(daily[index].date)),
            currency: dashboard.currency,
          ),
        ),
        Directionality(
          textDirection: TextDirection.ltr,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _axisLabel(start),
              if (daily.isNotEmpty)
                _axisLabel(axisDate.format(DateTime.parse(daily.last.date))),
            ],
          ),
        ),
      ],
    );
  }

  Widget _axisLabel(String text) => Text(
    text,
    textDirection: Directionality.of(context),
    style: NasehType.micro.copyWith(color: Colors.white),
  );
}

/// The popup over a tapped point: the day and what moved on it.
class _DayTooltip extends StatelessWidget {
  const _DayTooltip({
    required this.day,
    required this.date,
    required this.currency,
  });

  final DailyTotal day;
  final String date;
  final String currency;

  @override
  Widget build(BuildContext context) {
    String money(int value) => formatMoney(value, currency: currency);
    final rows = [
      (
        day.dayIncome == null
            ? tr('الدخل حتى اليوم', 'Income to date')
            : tr('دخل اليوم', 'Daily income'),
        money(day.dayIncome ?? day.income),
      ),
      (
        day.daySpending == null
            ? tr('الصرف حتى اليوم', 'Spending to date')
            : tr('صرف اليوم', 'Daily spending'),
        money(day.daySpending ?? day.spending),
      ),
      if (day.dayNet case final net?) ('صافي اليوم', money(net)),
    ];
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          boxShadow: const [
            BoxShadow(
              color: Color(0x33000000),
              blurRadius: 16,
              offset: Offset(0, 6),
            ),
          ],
        ),
        child: IntrinsicWidth(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 4,
            children: [
              Text(
                date,
                style: NasehType.captionMedium.copyWith(
                  color: NasehColors.ink900,
                ),
              ),
              for (final (label, value) in rows)
                Row(
                  spacing: 12,
                  children: [
                    Expanded(
                      child: Text(
                        nasehTranslate(context, label),
                        style: NasehType.micro.copyWith(
                          color: NasehColors.ink600,
                        ),
                      ),
                    ),
                    Text(
                      value,
                      style: NasehType.micro.copyWith(
                        color: NasehColors.ink900,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Income and spending beside the net, each with its arrow.
class _Flows extends StatelessWidget {
  const _Flows({required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    String money(int value) => formatMoney(value, currency: dashboard.currency);
    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 8,
      runSpacing: 6,
      children: [
        GlassPill(
          children: [
            const LucideIcon(Lucide.arrowDown, size: 14, color: Colors.white),
            GlassLabel(
              '${nasehTranslate(context, 'الدخل')} ${money(dashboard.income.total)}',
            ),
          ],
        ),
        GlassPill(
          children: [
            const LucideIcon(Lucide.arrowUp, size: 14, color: Colors.white),
            GlassLabel(
              '${nasehTranslate(context, 'الصرف')} ${money(dashboard.spending.total)}',
            ),
          ],
        ),
      ],
    );
  }
}

class _Change extends StatelessWidget {
  const _Change({required this.percent, required this.month});

  final int? percent;

  /// The month being looked at; the comparison is with the one before it.
  final DateTime month;

  @override
  Widget build(BuildContext context) {
    final value = percent;
    final previous = DateFormat(
      'MMMM',
      Localizations.localeOf(context).languageCode,
    ).format(DateTime(month.year, month.month - 1));
    final english = Localizations.localeOf(context).languageCode == 'en';
    final label = english
        ? switch (value) {
            null => 'First comparison month',
            0 => 'Same as $previous',
            _ =>
              '${value.abs()}% ${value > 0 ? 'more' : 'less'} than $previous',
          }
        : switch (value) {
            null => tr('أول شهر بنقارنه', 'First month to compare'),
            0 => tr('زي $previous بالظبط', 'Same as $previous'),
            _ => tr(
              '${formatCount(value.abs())}% ${value > 0 ? 'أكتر' : 'أقل'} من $previous',
              '${formatCount(value.abs())}% ${value > 0 ? 'more' : 'less'} than $previous',
            ),
          };
    return GlassPill(
      children: [
        if (value != null && value != 0)
          LucideIcon(
            value > 0 ? Lucide.arrowUp : Lucide.arrowDown,
            size: 14,
            color: Colors.white,
          ),
        GlassLabel(label),
      ],
    );
  }
}
