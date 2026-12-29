import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../../core/widgets/form_page.dart';
import 'contribution_sheet.dart';
import 'contributions_sheet.dart';
import 'contribution_tile.dart';
import 'goal_sheet.dart';
import 'goal_style.dart';

const _contributionsShown = 5;

enum _GoalAction { edit, archive, delete }

final _monthName = DateFormat('MMMM', 'ar_EG');

/// C5: one goal, how far it is, and the money that went in and out.
class GoalDetailScreen extends ConsumerStatefulWidget {
  const GoalDetailScreen({super.key, required this.id, this.clock});

  final String id;

  /// Tells what day it is; defaults to the device clock.
  final DateTime Function()? clock;

  @override
  ConsumerState<GoalDetailScreen> createState() => _GoalDetailScreenState();
}

class _GoalDetailScreenState extends ConsumerState<GoalDetailScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function(FinanceActions actions) action,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.isPlanLimit ? null : error.message;
      });
      if (error.isPlanLimit) showErrorSnack(messenger, router, error);
    }
  }

  Future<void> _delete() async {
    final confirmed = await showNasehConfirm(
      context,
      title: 'تمسح الهدف؟',
      message: 'الإيداعات اللي عليه هتتمسح معاه.',
      confirmLabel: 'امسح الهدف',
    );
    if (!confirmed) return;
    await _run((actions) async {
      await actions.deleteGoal(widget.id);
      if (mounted) context.pop();
    });
  }

  Future<void> _deleteContribution(GoalContribution entry) async {
    final confirmed = await showNasehConfirm(
      context,
      title: entry.isDeposit ? 'تمسح الإيداع؟' : 'تمسح السحب؟',
      message: '${formatMoney(entry.amount)} هتتشال من حساب الهدف.',
      confirmLabel: 'امسح',
    );
    if (!confirmed) return;
    await _run(
      (actions) => actions.deleteGoalContribution(widget.id, entry.id),
    );
  }

  Future<void> _openAll(List<GoalContribution> entries) async {
    final picked = await showContributionsSheet(context, entries);
    if (picked != null && mounted) await _deleteContribution(picked);
  }

  Future<void> _openMenu(Goal goal) async {
    final action = await showModalBottomSheet<_GoalAction>(
      context: context,
      showDragHandle: true,
      useRootNavigator: true,
      builder: (context) => _GoalMenu(goal: goal),
    );
    if (action == null || !mounted) return;
    switch (action) {
      case _GoalAction.edit:
        await showGoalSheet(context, editing: goal);
      case _GoalAction.archive:
        await _run(
          (actions) =>
              actions.updateGoal(widget.id, {'archived': !goal.archived}),
        );
      case _GoalAction.delete:
        await _delete();
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(goalDetailProvider(widget.id));
    final detail = async.value;
    final goal = detail?.goal;

    return Scaffold(
      appBar: NasehAppBar(
        title: goal?.name ?? '',
        action: goal == null
            ? null
            : NasehIconButton(
                icon: Lucide.more,
                tooltip: 'خيارات الهدف',
                onPressed: () => _openMenu(goal),
              ),
      ),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(goalDetailProvider(widget.id)),
            )
          : SafeArea(
              top: false,
              child: Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
                      children: [
                        _Summary(goal: detail.goal),
                        const SizedBox(height: 14),
                        _Facts(goal: detail.goal, now: widget.clock?.call()),
                        const SizedBox(height: 14),
                        _History(
                          entries: detail.contributions,
                          onAll: () => _openAll(detail.contributions),
                          onTap: _busy ? null : _deleteContribution,
                        ),
                        ErrorText(_error),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 0, 20, 34),
                    child: Row(
                      spacing: 10,
                      children: [
                        Expanded(
                          child: NasehButton(
                            label: 'اسحب',
                            variant: NasehButtonVariant.secondary,
                            onPressed: () => showContributionSheet(
                              context,
                              detail.goal,
                              ContributionType.withdrawal,
                            ),
                          ),
                        ),
                        Expanded(
                          child: NasehButton(
                            label: 'ضيف فلوس',
                            icon: Lucide.plus,
                            onPressed: () => showContributionSheet(
                              context,
                              detail.goal,
                              ContributionType.deposit,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}

class _GoalMenu extends StatelessWidget {
  const _GoalMenu({required this.goal});

  final Goal goal;

  @override
  Widget build(BuildContext context) {
    Widget item(
      _GoalAction action,
      LucideIconData icon,
      String label, {
      Color? color,
    }) => ListTile(
      leading: LucideIcon(icon, color: color ?? NasehPalette.of(context).ink),
      title: NasehText(
        label,
        style: NasehType.bodyStrong.copyWith(
          color: color ?? NasehPalette.of(context).ink,
        ),
      ),
      onTap: () => Navigator.pop(context, action),
    );

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            item(_GoalAction.edit, Lucide.edit, 'تعديل الهدف'),
            item(
              _GoalAction.archive,
              goal.archived ? Lucide.archiveRestore : Lucide.archive,
              goal.archived ? 'رجّعه من الأرشيف' : 'أرشف الهدف',
            ),
            item(
              _GoalAction.delete,
              Lucide.trash,
              'امسح الهدف',
              color: context.tone(NasehColors.danger500),
            ),
          ],
        ),
      ),
    );
  }
}

/// How much is saved, the bar and what is left.
class _Summary extends StatelessWidget {
  const _Summary({required this.goal});

  final Goal goal;

  String get _footer {
    if (goal.isDone) return 'الهدف اتحقق';
    final left = 'فاضل ${formatAmount(goal.remainingAmount)}';
    final deadline = goal.deadline;
    return deadline == null ? left : '$left · الميعاد ${monthYear(deadline)}';
  }

  @override
  Widget build(BuildContext context) {
    final soft = Colors.white.withValues(alpha: 0.85);
    return BrandGradientBox(
      angle: 148.796,
      radius: BorderRadius.circular(NasehShape.dialog),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 22),
      child: Column(
        spacing: 4,
        children: [
          NasehText('جمعت', style: NasehType.body.copyWith(color: soft)),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: 6,
            children: [
              Text(
                formatAmount(goal.savedAmount),
                textDirection: TextDirection.ltr,
                style: NasehType.display.copyWith(color: Colors.white),
              ),
              Text(
                'من ${formatAmount(goal.targetAmount)}',
                style: NasehType.h3.copyWith(color: soft),
              ),
            ],
          ),
          ShareBar(
            key: ValueKey('detail-bar-${goal.id}'),
            share: goal.percent.toDouble(),
            color: Colors.white,
            track: const Color(0x40FFFFFF),
            height: 10,
          ),
          Text(_footer, style: NasehType.captionMedium.copyWith(color: soft)),
        ],
      ),
    );
  }
}

/// Monthly saving, age and when the goal is expected to be reached.
class _Facts extends StatelessWidget {
  const _Facts({required this.goal, this.now});

  final Goal goal;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final eta = goal.etaDate;
    final facts = [
      ('متوقع', eta == null ? '—' : _monthName.format(eta)),
      ('بقالك', goalAge(goal, now: now)),
      (
        'شهريًا',
        goal.monthlyContribution == 0
            ? '—'
            : formatAmount(goal.monthlyContribution),
      ),
    ];
    return Row(
      spacing: 10,
      children: [
        for (final (label, value) in facts)
          Expanded(
            child: NasehCard(
              radius: NasehShape.tile,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: SizedBox(
                width: double.infinity,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 2,
                  children: [
                    Text(
                      label,
                      style: NasehType.caption.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(value, style: NasehType.numberM),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _History extends StatelessWidget {
  const _History({
    required this.entries,
    required this.onAll,
    required this.onTap,
  });

  final List<GoalContribution> entries;
  final VoidCallback onAll;
  final ValueChanged<GoalContribution>? onTap;

  @override
  Widget build(BuildContext context) {
    final shown = entries.take(_contributionsShown);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 14,
      children: [
        SectionHeader(
          title: 'الإيداعات',
          action: entries.isEmpty ? null : 'الكل',
          onTap: onAll,
        ),
        NasehCard(
          radius: 20,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          child: entries.isEmpty
              ? Padding(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: NasehText(
                      'لسه مفيش إيداعات على الهدف ده.',
                      style: NasehType.body.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ),
                )
              : Column(
                  children: [
                    for (final entry in shown)
                      ContributionTile(
                        contribution: entry,
                        onTap: onTap == null ? null : () => onTap!(entry),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}
