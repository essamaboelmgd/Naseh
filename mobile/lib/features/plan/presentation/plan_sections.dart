import '../../../core/format/format.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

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
import '../application/plan_form.dart';
import 'share_editor.dart';
import '../../../core/localization/app_language.dart';

/// The emergency fund: saved so far, months covered, or a way to start one,
/// then how the suggested target is worked out and the months it aims for.
class EmergencyCard extends StatelessWidget {
  const EmergencyCard({
    super.key,
    required this.fund,
    this.onMonthsChanged,
    this.busy = false,
  });

  final EmergencyFund fund;

  /// Saves a new number of months; null hides the stepper.
  final ValueChanged<int>? onMonthsChanged;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          fund.exists ? _FundProgress(fund: fund) : _StartFund(fund: fund),
          Divider(height: 1, color: NasehPalette.of(context).line),
          _EmergencyTarget(
            fund: fund,
            onMonthsChanged: busy ? null : onMonthsChanged,
          ),
        ],
      ),
    );
  }
}

class _FundProgress extends StatelessWidget {
  const _FundProgress({required this.fund});

  final EmergencyFund fund;

  @override
  Widget build(BuildContext context) {
    final months = fund.months;
    final target = fund.target;
    final percent = target == null || target == 0
        ? 0.0
        : fund.saved * 100 / target;
    final eta = fund.etaDate;
    return InkWell(
      onTap: () => context.push('/goals/${fund.goalId}'),
      child: Padding(
        padding: const EdgeInsets.all(16),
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
                            ? tr(
                                'مفيش مصاريف نقيس عليها',
                                'There is no spending history to use',
                              )
                            : '${tr('بيغطي', 'Covers')} ${months.toStringAsFixed(months % 1 == 0 ? 0 : 1)} '
                                  '${tr('من ${monthCount(fund.targetMonths)}', 'of ${monthCount(fund.targetMonths)}')}',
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
            ShareBar(
              share: percent,
              color: context.tone(NasehColors.danger500),
              height: 8,
            ),
            if (eta != null)
              Text(
                tr(
                  'هتكمّله ${monthYear(eta)}',
                  'Complete by ${monthYear(eta)}',
                ),
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _StartFund extends StatelessWidget {
  const _StartFund({required this.fund});

  final EmergencyFund fund;

  @override
  Widget build(BuildContext context) {
    return InkWell(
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
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          spacing: 12,
          children: [
            const IconBadge(icon: Lucide.shield, tone: 'red'),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NasehText('ابدأ صندوق طوارئ', style: NasehType.bodyStrong),
                  NasehText(
                    'فلوس على جنب لو حصل ظرف، زي شغل وقف أو مصاريف علاج.',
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
      ),
    );
  }
}

/// «إزاي بنحسب الهدف»: average monthly spending times the months, and the
/// months as a − / + stepper.
class _EmergencyTarget extends StatelessWidget {
  const _EmergencyTarget({required this.fund, required this.onMonthsChanged});

  final EmergencyFund fund;
  final ValueChanged<int>? onMonthsChanged;

  String get _basis => switch (fund.spendingMonths) {
    0 => tr('مصروفك الشهر ده لحد دلوقتي', 'Your spending so far this month'),
    1 => tr('مصروفك الشهر اللي فات', 'Your spending last month'),
    final months => tr(
      'متوسط مصروفك آخر ${monthCount(months)}',
      'Your average spending over the last ${monthCount(months)}',
    ),
  };

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final months = fund.targetMonths;
    final change = onMonthsChanged;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          if (fund.monthlySpending == 0)
            NasehText(
              'سجّل مصاريفك وناصح يقترح لك هدف على قدها.',
              key: const ValueKey('emergency-formula'),
              style: NasehType.caption.copyWith(color: palette.muted),
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 2,
              children: [
                Text(
                  tr(
                    'الهدف المقترح: ${formatMoney(fund.recommendedTarget)}',
                    'Suggested target: ${formatMoney(fund.recommendedTarget)}',
                  ),
                  style: NasehType.bodyStrong.copyWith(color: palette.ink),
                ),
                Text(
                  '${tr('$_basis ${formatMoney(fund.monthlySpending)}، ', '$_basis ${formatMoney(fund.monthlySpending)}, ')}'
                  '${tr('مضروب في ${monthCount(months)}.', 'times ${monthCount(months)}.')}',
                  key: const ValueKey('emergency-formula'),
                  style: NasehType.caption.copyWith(color: palette.muted),
                ),
              ],
            ),
          Row(
            children: [
              Expanded(
                child: NasehText(
                  'يكفّيك كام شهر؟',
                  style: NasehType.captionMedium.copyWith(color: palette.ink),
                ),
              ),
              PlanStepButton(
                label: 'شهر أقل',
                onTap: change == null || months <= minEmergencyMonths
                    ? null
                    : () => change(months - 1),
              ),
              SizedBox(
                width: 76,
                child: Text(
                  monthCount(months),
                  textAlign: TextAlign.center,
                  style: NasehType.bodyStrong,
                ),
              ),
              PlanStepButton(
                label: 'شهر زيادة',
                icon: Lucide.plus,
                onTap: change == null || months >= maxEmergencyMonths
                    ? null
                    : () => change(months + 1),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// This period's money in date order: what comes in, what is set aside for
/// goals and bills, and what is left for everyday spending.
class TimelinePanel extends StatelessWidget {
  const TimelinePanel({
    super.key,
    required this.entries,
    this.goalNames = const [],
  });

  final List<TimelineEntry> entries;

  /// Names of the goals that get money this month, for the goals row.
  final List<String> goalNames;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Column(
        children: [
          for (final entry in entries)
            _TimelineRow(entry: entry, goalNames: goalNames),
        ],
      ),
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({required this.entry, required this.goalNames});

  final TimelineEntry entry;
  final List<String> goalNames;

  String get _title => switch (entry.type) {
    TimelineType.income when entry.status == TimelineStatus.expected => tr(
      'دخل لسه ما وصلش',
      'Income not received yet',
    ),
    TimelineType.income => entry.title ?? tr('دخل وصلك', 'Income received'),
    TimelineType.goals => tr('تحويش لأهدافك', 'Saving for your goals'),
    TimelineType.obligation =>
      entry.title ?? tr('فاتورة أو قسط', 'Bill or instalment'),
    TimelineType.leftover => tr(
      'يفضل لمصاريفك اليومية',
      'Left for everyday spending',
    ),
  };

  /// One plain line under the title saying what the row means.
  String? get _note => switch (entry.type) {
    TimelineType.income when entry.status == TimelineStatus.expected => tr(
      'الجزء اللي مستنيه من دخلك الشهر ده',
      'The part of your income due this month',
    ),
    TimelineType.income => null,
    TimelineType.goals =>
      goalNames.isEmpty
          ? tr('بيتحط على جنب كل شهر', 'Set aside each month')
          : goalNames.join(tr('، ', ', ')),
    TimelineType.obligation => switch (entry.kind) {
      'SUBSCRIPTION' => tr('اشتراك', 'Subscription'),
      'INSTALLMENT' => tr('قسط', 'Installment'),
      _ => tr('فاتورة', 'Bill'),
    },
    TimelineType.leftover => tr(
      'بعد الفواتير والأهداف، ده اللي تصرف منه',
      'After bills and goals, this is what you can spend',
    ),
  };

  LucideIconData get _icon => switch (entry.type) {
    TimelineType.income => Lucide.arrowDown,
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
      entry.type == TimelineType.income
          ? tr('وصل', 'Received')
          : tr('اتدفع', 'Paid'),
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
    final palette = NasehPalette.of(context);
    final date = entry.date;
    final pill = _pill;
    final note = joinDetails([?_note, if (date != null) dayMonth(date)]);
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
                NasehText(
                  _title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.bodyStrong,
                ),
                if (note.isNotEmpty)
                  Text(
                    note,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(color: palette.muted),
                  ),
              ],
            ),
          ),
          if (pill != null)
            StatusPill(label: pill.$1, color: pill.$2, background: pill.$3),
          MoneyText(
            entry.amount,
            signed: true,
            color: entry.amount > 0 ? null : palette.ink,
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
        color: context.tone(NasehColors.accent50),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 8,
            children: [
              LucideIcon(
                Lucide.spark,
                size: 18,
                color: context.tone(NasehColors.ink900),
              ),
              NasehText(
                'نصايح للخطة',
                style: NasehType.bodyStrong.copyWith(
                  color: context.tone(NasehColors.ink900),
                ),
              ),
            ],
          ),
          for (final insight in insights)
            Text(
              insight.text,
              style: NasehType.caption.copyWith(
                color: context.tone(NasehColors.ink900),
              ),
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
    (Lucide.listChecks, 'العادات', '/habits'),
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
                    Expanded(
                      child: NasehText(label, style: NasehType.bodyStrong),
                    ),
                    LucideIcon(
                      forwardChevron(context),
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
