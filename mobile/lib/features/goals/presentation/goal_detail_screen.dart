import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../../core/widgets/form_page.dart';
import 'contribution_sheet.dart';
import 'contributions_sheet.dart';
import 'goal_detail_parts.dart';
import 'contribution_tile.dart';
import 'goal_sheet.dart';

const _contributionsShown = 5;

enum _GoalAction { edit, archive, delete }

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
        _error = error.isPlanLimit ? null : correctionMessage(error);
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
      title: entry.isDeposit
          ? tr('تمسح الإيداع؟', 'Delete this deposit?')
          : tr('تمسح السحب؟', 'Delete this withdrawal?'),
      message: tr(
        '${formatMoney(entry.amount)} هتتشال من حساب الهدف.',
        '${formatMoney(entry.amount)} will be removed from the goal.',
      ),
      confirmLabel: 'امسح',
    );
    if (!confirmed) return;
    await _run(
      (actions) => actions.deleteGoalContribution(widget.id, entry.id),
    );
  }

  Future<void> _openAll(List<GoalContribution> entries) async {
    final picked = await showContributionsSheet(context, entries);
    if (picked == null || !mounted) return;
    if (!picked.edit) return _deleteContribution(picked.entry);
    final goal = ref.read(goalDetailProvider(widget.id)).value?.goal;
    if (goal != null) await _editContribution(goal, picked.entry);
  }

  Future<void> _editContribution(Goal goal, GoalContribution entry) =>
      showContributionSheet(context, goal, entry.type, editing: entry);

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
        verbatim: true,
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
                        GoalSummaryCard(goal: detail.goal),
                        const SizedBox(height: 14),
                        GoalFacts(goal: detail.goal, now: widget.clock?.call()),
                        const SizedBox(height: 14),
                        _History(
                          entries: detail.contributions,
                          onAll: () => _openAll(detail.contributions),
                          onDelete: _busy ? null : _deleteContribution,
                          onEdit: _busy
                              ? null
                              : (entry) =>
                                    _editContribution(detail.goal, entry),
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
              goal.archived
                  ? tr('رجّعه من الأرشيف', 'Restore from archive')
                  : tr('أرشف الهدف', 'Archive goal'),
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

class _History extends StatelessWidget {
  const _History({
    required this.entries,
    required this.onAll,
    required this.onDelete,
    required this.onEdit,
  });

  final List<GoalContribution> entries;
  final VoidCallback onAll;
  final ValueChanged<GoalContribution>? onDelete;
  final ValueChanged<GoalContribution>? onEdit;

  @override
  Widget build(BuildContext context) {
    final shown = entries.take(_contributionsShown);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 14,
      children: [
        SectionHeader(
          title: 'الإيداعات',
          action: entries.isEmpty ? null : tr('الكل', 'All'),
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
                        onDelete: onDelete == null
                            ? null
                            : () => onDelete!(entry),
                        onEdit: onEdit == null ? null : () => onEdit!(entry),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}
