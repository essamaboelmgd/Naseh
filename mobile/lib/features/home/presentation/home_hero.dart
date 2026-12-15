import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/data/finance_models.dart';
import '../../soon/coming_soon_screen.dart';

final _axisDate = DateFormat('d MMMM', 'ar_EG');

/// The month the salary period mostly falls in.
DateTime periodMonth(Period period) =>
    period.start.add(Duration(days: period.days ~/ 2)).toLocal();

enum _Figure { spending, income }

/// The green top of the home screen: who, which figure, and its month so far.
class HomeHero extends StatefulWidget {
  const HomeHero({super.key, required this.name, required this.dashboard});

  final String? name;
  final Dashboard? dashboard;

  /// How far the sheet below slides up over the gradient.
  static const overlap = 28.0;

  @override
  State<HomeHero> createState() => _HomeHeroState();
}

class _HomeHeroState extends State<HomeHero> {
  var _figure = _Figure.spending;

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
          SizedBox(height: 100, child: _TopRow(name: widget.name)),
          _HeroTabs(
            income: _figure == _Figure.income,
            onSpending: () => setState(() => _figure = _Figure.spending),
            onIncome: () => setState(() => _figure = _Figure.income),
          ),
          if (dashboard != null) _Month(dashboard: dashboard, figure: _figure),
        ],
      ),
    );
  }
}

class _TopRow extends StatelessWidget {
  const _TopRow({required this.name});

  final String? name;

  @override
  Widget build(BuildContext context) {
    final initial = name?.trim().characters.firstOrNull;
    return Row(
      children: [
        Semantics(
          button: true,
          label: 'الإعدادات',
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
        _GlassPill(
          onTap: () => context.push(SoonFeature.streak.location),
          children: const [
            LucideIcon(Lucide.fire, size: 14, color: Colors.white),
            _GlassLabel('قريبًا'),
          ],
        ),
        const SizedBox(width: 8),
        NasehIconButton(
          icon: Lucide.bell,
          tooltip: 'التنبيهات',
          style: NasehIconStyle.onBrand,
          onPressed: () => context.push(SoonFeature.notifications.location),
        ),
      ],
    );
  }
}

class _GlassLabel extends StatelessWidget {
  const _GlassLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: NasehType.captionMedium.copyWith(color: Colors.white));
}

class _GlassPill extends StatelessWidget {
  const _GlassPill({required this.children, this.onTap});

  final List<Widget> children;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0x33FFFFFF),
      shape: const StadiumBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const StadiumBorder(),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 4,
            children: children,
          ),
        ),
      ),
    );
  }
}

class _HeroTabs extends StatelessWidget {
  const _HeroTabs({
    required this.income,
    required this.onSpending,
    required this.onIncome,
  });

  final bool income;
  final VoidCallback onSpending;
  final VoidCallback onIncome;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        spacing: 4,
        children: [
          _tab('نظرة عامة', onSpending, active: !income),
          _tab('الدخل', onIncome, active: income),
          _tab(
            'صافي الثروة',
            () => context.push(SoonFeature.netWorth.location),
          ),
          _tab('المدفوعات', () => context.go('/planning?tab=recurring')),
        ],
      ),
    );
  }

  Widget _tab(String label, VoidCallback onTap, {bool active = false}) {
    return Semantics(
      button: true,
      selected: active,
      child: Material(
        color: active ? NasehColors.bgSurface : Colors.transparent,
        shape: const StadiumBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const StadiumBorder(),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Text(
              label,
              style: active
                  ? NasehType.bodyStrong.copyWith(color: NasehColors.brand600)
                  : NasehType.captionMedium.copyWith(color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}

class _Month extends StatelessWidget {
  const _Month({required this.dashboard, required this.figure});

  final Dashboard dashboard;
  final _Figure figure;

  @override
  Widget build(BuildContext context) {
    final spending = figure == _Figure.spending;
    final comparison = spending ? dashboard.spending : dashboard.income;
    final title = spending ? 'صرفك الشهر ده' : 'دخلك الشهر ده';
    final start = _axisDate.format(dashboard.period.start.toLocal());
    final daily = dashboard.daily;

    return Column(
      spacing: 14,
      children: [
        InkWell(
          onTap: () => context.push(SoonFeature.dateFilter.location),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 6,
            children: [
              Text(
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
        _Amount(piastres: comparison.total, currency: dashboard.currency),
        _Change(
          percent: comparison.changePercent,
          month: periodMonth(dashboard.period),
        ),
        LineChart(
          values: [
            for (final day in daily) spending ? day.spending : day.income,
          ],
          color: Colors.white,
          hole: NasehColors.brand500,
          height: 84,
          semanticLabel: '$title من $start',
        ),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _axisLabel(start),
            if (daily.isNotEmpty)
              _axisLabel(_axisDate.format(DateTime.parse(daily.last.date))),
          ],
        ),
      ],
    );
  }

  Widget _axisLabel(String text) =>
      Text(text, style: NasehType.micro.copyWith(color: Colors.white));
}

class _Amount extends StatelessWidget {
  const _Amount({required this.piastres, required this.currency});

  final int piastres;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        spacing: 8,
        children: [
          Text(
            formatAmount(piastres),
            textDirection: TextDirection.ltr,
            style: NasehType.display.copyWith(color: Colors.white),
          ),
          Text(
            currencyLabel(currency),
            style: NasehType.h3.copyWith(color: Colors.white),
          ),
        ],
      ),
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
      'ar_EG',
    ).format(DateTime(month.year, month.month - 1));
    final label = switch (value) {
      null => 'أول شهر بنقارنه',
      0 => 'زي $previous بالظبط',
      _ =>
        '${formatCount(value.abs())}% ${value > 0 ? 'أكتر' : 'أقل'} من $previous',
    };
    return _GlassPill(
      children: [
        if (value != null && value != 0)
          LucideIcon(
            value > 0 ? Lucide.arrowUp : Lucide.arrowDown,
            size: 14,
            color: Colors.white,
          ),
        _GlassLabel(label),
      ],
    );
  }
}
