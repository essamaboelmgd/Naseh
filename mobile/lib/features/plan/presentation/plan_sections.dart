import '../../../core/localization/naseh_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../goals/application/goal_form.dart';
import '../../goals/presentation/goal_sheet.dart';
import '../../goals/presentation/goal_style.dart';
import 'plan_style.dart';

/// Income split into essentials, wants and savings, with how much of each is used.
class BucketsPanel extends StatelessWidget {
  const BucketsPanel({super.key, required this.plan});

  final FinancialPlan plan;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Row(
            children: [
              Expanded(child: NasehText('توزيع دخلك', style: NasehType.h3)),
              Text(
                formatMoney(plan.expectedIncome, currency: plan.currency),
                style: NasehType.captionMedium.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
          for (final bucket in plan.buckets) _BucketRow(bucket: bucket),
        ],
      ),
    );
  }
}

class _BucketRow extends StatelessWidget {
  const _BucketRow({required this.bucket});

  final PlanBucket bucket;

  @override
  Widget build(BuildContext context) {
    final color = bucketColor(bucket.status);
    return Column(
      spacing: 8,
      children: [
        Row(
          spacing: 8,
          children: [
            Expanded(
              child: Text(
                '${bucketTitles[bucket.key]!} · ${formatPercent(bucket.percent)}',
                style: NasehType.bodyStrong,
              ),
            ),
            Text(
              '${formatAmount(bucket.spent)} / ${formatAmount(bucket.planned)}',
              textDirection: TextDirection.ltr,
              style: NasehType.captionMedium.copyWith(
                color: bucket.status == BucketStatus.over
                    ? NasehColors.danger500
                    : NasehPalette.of(context).muted,
              ),
            ),
          ],
        ),
        ShareBar(
          key: ValueKey('bucket-${bucket.key.api}'),
          share: bucket.planned == 0 ? 0 : bucket.spent * 100 / bucket.planned,
          color: color,
          height: 8,
        ),
      ],
    );
  }
}

/// The emergency fund: saved so far, months covered, or a way to start one.
class EmergencyCard extends StatelessWidget {
  const EmergencyCard({super.key, required this.fund});

  final EmergencyFund fund;

  @override
  Widget build(BuildContext context) {
    if (!fund.exists) return _StartFund(fund: fund);
    final months = fund.months;
    final target = fund.target;
    final percent = target == null || target == 0
        ? 0.0
        : fund.saved * 100 / target;
    final eta = fund.etaDate;
    return NasehCard(
      radius: 20,
      onTap: () => context.push('/goals/${fund.goalId}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 12,
            children: [
              const IconBadge(icon: Lucide.shield, tone: 'red'),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NasehText('صندوق الطوارئ', style: NasehType.bodyStrong),
                    Text(
                      months == null
                          ? 'مفيش مصاريف نقيس عليها'
                          : 'بيغطي ${months.toStringAsFixed(months % 1 == 0 ? 0 : 1)} '
                                'من ${monthCount(fund.targetMonths)}',
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ],
                ),
              ),
              MoneyText(fund.saved, style: NasehType.bodyStrong),
            ],
          ),
          ShareBar(share: percent, color: NasehColors.danger500, height: 8),
          Text(
            eta == null
                ? 'الهدف المقترح ${formatMoney(fund.recommendedTarget)}'
                : 'هتكمّله ${monthYear(eta)}',
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        ],
      ),
    );
  }
}

class _StartFund extends StatelessWidget {
  const _StartFund({required this.fund});

  final EmergencyFund fund;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      onTap: () => showGoalSheet(
        context,
        canBeEmergency: true,
        prefill: GoalForm(
          name: 'صندوق الطوارئ',
          target: fund.recommendedTarget == 0
              ? ''
              : toInputText(fund.recommendedTarget),
          icon: 'shield',
          tone: 'red',
          priority: true,
          emergency: true,
        ),
      ),
      child: Row(
        spacing: 12,
        children: [
          const IconBadge(icon: Lucide.shield, tone: 'red'),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                NasehText('ابدأ صندوق طوارئ', style: NasehType.bodyStrong),
                Text(
                  fund.recommendedTarget == 0
                      ? 'يغطي مصاريفك ${monthCount(fund.targetMonths)}'
                      : 'الهدف المقترح ${formatMoney(fund.recommendedTarget)} '
                            '(${monthCount(fund.targetMonths)} مصاريف)',
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          const LucideIcon(Lucide.plus, size: 20),
        ],
      ),
    );
  }
}

/// This period's income, bills and goal money in date order.
class TimelinePanel extends StatelessWidget {
  const TimelinePanel({super.key, required this.entries});

  final List<TimelineEntry> entries;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Column(
        children: [for (final entry in entries) _TimelineRow(entry: entry)],
      ),
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({required this.entry});

  final TimelineEntry entry;

  String get _title => switch (entry.type) {
    TimelineType.income when entry.status == TimelineStatus.expected =>
      'دخل متوقع لسه ما اتقبضش',
    TimelineType.goals => 'مخصص للأهداف',
    TimelineType.leftover => 'اللي هيفضل',
    _ => entry.title ?? '',
  };

  LucideIconData get _icon => switch (entry.type) {
    TimelineType.income => Lucide.arrowUp,
    TimelineType.goals => Lucide.target,
    TimelineType.obligation => Lucide.homeBill,
    TimelineType.leftover => Lucide.wallet,
  };

  String get _tone => switch (entry.type) {
    TimelineType.income => 'green',
    TimelineType.goals => 'violet',
    TimelineType.obligation => 'orange',
    TimelineType.leftover => 'gray',
  };

  (String, Color, Color)? get _pill => switch (entry.status) {
    TimelineStatus.done => (
      entry.type == TimelineType.income ? 'اتقبض' : 'اتدفع',
      NasehColors.brand600,
      NasehColors.brand50,
    ),
    TimelineStatus.overdue => (
      'متأخر',
      NasehColors.danger500,
      NasehColors.danger50,
    ),
    _ => null,
  };

  @override
  Widget build(BuildContext context) {
    final date = entry.date;
    final pill = _pill;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        spacing: 12,
        children: [
          IconBadge(icon: _icon, tone: _tone),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 2,
              children: [
                Text(
                  _title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.bodyStrong,
                ),
                if (date != null)
                  Text(
                    dayMonth(date),
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
              ],
            ),
          ),
          if (pill != null)
            StatusPill(label: pill.$1, color: pill.$2, background: pill.$3),
          MoneyText(
            entry.amount,
            signed: true,
            color: NasehColors.ink900,
            style: NasehType.bodyStrong,
          ),
        ],
      ),
    );
  }
}

/// Short advice from the server, most urgent first.
class InsightsPanel extends StatelessWidget {
  const InsightsPanel({super.key, required this.insights});

  final List<PlanInsight> insights;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NasehColors.accent50,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 8,
            children: [
              const LucideIcon(
                Lucide.spark,
                size: 18,
                color: NasehColors.ink900,
              ),
              NasehText('نصايح للخطة', style: NasehType.bodyStrong),
            ],
          ),
          for (final insight in insights)
            Text(
              insight.text,
              style: NasehType.caption.copyWith(color: NasehColors.ink900),
            ),
        ],
      ),
    );
  }
}

/// Doors to goals, budgets and bills, which live under the plan.
class PlanShortcuts extends StatelessWidget {
  const PlanShortcuts({super.key});

  static const _items = [
    (Lucide.target, 'أهدافك', '/planning/goals'),
    (Lucide.pie, 'الميزانيات', '/planning/budgets'),
    (Lucide.calendar, 'الالتزامات والاشتراكات', '/planning/obligations'),
    (Lucide.check, 'المهام والمواعيد', '/tasks'),
    (Lucide.users, 'العيلة', '/family'),
    (Lucide.list, 'المراجعة اليومية', '/daily-review'),
  ];

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      child: Column(
        children: [
          for (final (icon, label, location) in _items)
            InkWell(
              onTap: () => context.push(location),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Row(
                  spacing: 12,
                  children: [
                    LucideIcon(icon, size: 20),
                    Expanded(child: Text(label, style: NasehType.bodyStrong)),
                    LucideIcon(
                      Lucide.chevronLeft,
                      size: 18,
                      color: NasehPalette.of(context).subtle,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
