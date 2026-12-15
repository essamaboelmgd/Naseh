import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_filter.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/debt_groups.dart';
import 'debt_sheet.dart';
import 'debt_style.dart';
import 'debt_widgets.dart';
import 'settle_sheet.dart';

/// The third tab of the planning hub: who owes whom.
class DebtsTab extends ConsumerStatefulWidget {
  const DebtsTab({super.key});

  @override
  ConsumerState<DebtsTab> createState() => _DebtsTabState();
}

class _DebtsTabState extends ConsumerState<DebtsTab> {
  DebtDirection _direction = DebtDirection.lent;
  final _selected = <String>{};
  bool _selecting = false;

  void _setDirection(DebtDirection direction) => setState(() {
    _direction = direction;
    _selected.clear();
  });

  void _startSelecting(String? first) => setState(() {
    _selecting = true;
    if (first != null) _selected.add(first);
  });

  void _stopSelecting() => setState(() {
    _selecting = false;
    _selected.clear();
  });

  void _toggle(String id) => setState(() {
    if (!_selected.remove(id)) _selected.add(id);
  });

  Future<void> _settleSelected(List<Debt> chosen) async {
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    final choice = await showSettleSheet(
      context,
      title: 'سدد المحدد',
      message:
          '${debtCount(chosen.length)} بإجمالي '
          '${formatMoney(chosen.fold(0, (sum, d) => sum + d.remaining))}.',
      confirmLabel: 'سدد',
    );
    if (choice == null || !mounted) return;
    try {
      final result = await ref.read(financeActionsProvider).settleDebts([
        for (final d in chosen) d.id,
      ], accountId: choice.accountOrNull);
      if (mounted) _stopSelecting();
      messenger.showSnackBar(
        SnackBar(content: Text('اتسدد ${debtCount(result.count)}.')),
      );
    } on ApiException catch (error) {
      showErrorSnack(messenger, router, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final filter = DebtFilter(direction: _direction);
    final provider = debtsProvider(filter);
    final async = ref.watch(provider);
    final data = async.value;
    final groups = data == null
        ? const <PersonDebts>[]
        : groupByPerson(data.items);
    final chosen = [
      for (final group in groups)
        for (final debt in group.debts)
          if (_selected.contains(debt.id)) debt,
    ];

    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(provider);
              await ref
                  .read(provider.future)
                  .then<void>((_) {}, onError: (Object _) {});
            },
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
              children: [
                if (data == null)
                  AsyncBody(
                    error: async.hasError ? errorMessage(async.error!) : null,
                    onRetry: () => ref.invalidate(provider),
                  )
                else ...[
                  if (data.summary.highDebt) const _HighDebtWarning(),
                  _SummaryCard(summary: data.summary),
                  const SizedBox(height: 16),
                  _DirectionTabs(
                    selected: _direction,
                    onChanged: _setDirection,
                  ),
                  const SizedBox(height: 16),
                  if (groups.isEmpty)
                    _EmptyDebts(direction: _direction)
                  else ...[
                    _ListHeader(
                      selecting: _selecting,
                      onStart: () => _startSelecting(null),
                      onCancel: _stopSelecting,
                    ),
                    for (final group in groups)
                      _PersonCard(
                        group: group,
                        direction: _direction,
                        selecting: _selecting,
                        selected: _selected,
                        onToggle: _toggle,
                        onLongPress: _startSelecting,
                      ),
                  ],
                  NasehButton(
                    label: 'دين جديد',
                    variant: NasehButtonVariant.secondary,
                    icon: Lucide.plus,
                    onPressed: () =>
                        showDebtSheet(context, direction: _direction),
                  ),
                ],
              ],
            ),
          ),
        ),
        if (_selecting && chosen.isNotEmpty)
          _SelectionBar(
            chosen: chosen,
            onSettle: () => _settleSelected(chosen),
          ),
      ],
    );
  }
}

class _HighDebtWarning extends StatelessWidget {
  const _HighDebtWarning();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: 16),
      child: Card(
        color: NasehColors.warning50,
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              LucideIcon(Lucide.alert, color: NasehColors.warning500),
              SizedBox(width: 12),
              Expanded(
                child: Text(
                  'الديون اللي عليك كبيرة بالنسبة لدخلك. ابدأ بسداد الأكبر.',
                  style: NasehTextStyles.bodyStrong,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.summary});

  final DebtSummary summary;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const QuietText('الصافي'),
            const SizedBox(height: 4),
            MoneyText(
              summary.net,
              currency: summary.currency,
              style: NasehTextStyles.numberL,
              signed: true,
              color: summary.net < 0 ? NasehColors.danger500 : null,
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: _Stat(
                    label: 'ليك',
                    value: summary.lent,
                    currency: summary.currency,
                    color: NasehColors.brand600,
                  ),
                ),
                Expanded(
                  child: _Stat(
                    label: 'عليك',
                    value: summary.borrowed,
                    currency: summary.currency,
                    color: NasehColors.danger500,
                  ),
                ),
              ],
            ),
            if (summary.overdueCount > 0) ...[
              const SizedBox(height: 12),
              Text(
                'متأخر: ${debtCount(summary.overdueCount)}',
                style: NasehTextStyles.captionMedium.copyWith(
                  color: NasehColors.danger500,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({
    required this.label,
    required this.value,
    required this.currency,
    required this.color,
  });

  final String label;
  final int value;
  final String currency;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        QuietText(label),
        MoneyText(
          value,
          currency: currency,
          style: NasehTextStyles.numberM,
          color: color,
        ),
      ],
    );
  }
}

class _DirectionTabs extends StatelessWidget {
  const _DirectionTabs({required this.selected, required this.onChanged});

  final DebtDirection selected;
  final ValueChanged<DebtDirection> onChanged;

  @override
  Widget build(BuildContext context) {
    return SegmentedButton<DebtDirection>(
      showSelectedIcon: false,
      segments: [
        for (final direction in DebtDirection.values)
          ButtonSegment(
            value: direction,
            label: Text(debtDirectionLabels[direction]!),
          ),
      ],
      selected: {selected},
      onSelectionChanged: (values) => onChanged(values.first),
    );
  }
}

class _ListHeader extends StatelessWidget {
  const _ListHeader({
    required this.selecting,
    required this.onStart,
    required this.onCancel,
  });

  final bool selecting;
  final VoidCallback onStart;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            selecting ? 'اختار الديون اللي هتسددها' : 'الأشخاص',
            style: NasehTextStyles.h3,
          ),
        ),
        TextButton(
          onPressed: selecting ? onCancel : onStart,
          child: Text(selecting ? 'إلغاء' : 'تحديد'),
        ),
      ],
    );
  }
}

class _PersonCard extends StatelessWidget {
  const _PersonCard({
    required this.group,
    required this.direction,
    required this.selecting,
    required this.selected,
    required this.onToggle,
    required this.onLongPress,
  });

  final PersonDebts group;
  final DebtDirection direction;
  final bool selecting;
  final Set<String> selected;
  final ValueChanged<String> onToggle;
  final ValueChanged<String> onLongPress;

  @override
  Widget build(BuildContext context) {
    final person = group.person;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                key: ValueKey('person-${person.id}'),
                onTap: () => context.push('/people/${person.id}'),
                borderRadius: BorderRadius.circular(NasehRadius.sm),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Row(
                    children: [
                      PersonAvatar(name: person.name, size: 40),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(person.name, style: NasehTextStyles.h3),
                            QuietText(debtCount(group.debts.length)),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          MoneyText(
                            group.remaining,
                            currency: group.debts.first.currency,
                            style: NasehTextStyles.numberM,
                            color: debtDirectionColor(direction),
                          ),
                          QuietText(debtDirectionPhrase(direction)),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const Divider(height: 1, color: NasehColors.lineDefault),
              for (final debt in group.debts)
                DebtTile(
                  debt: debt,
                  selecting: selecting,
                  selected: selected.contains(debt.id),
                  onToggle: () => onToggle(debt.id),
                  onLongPress: () => onLongPress(debt.id),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SelectionBar extends StatelessWidget {
  const _SelectionBar({required this.chosen, required this.onSettle});

  final List<Debt> chosen;
  final VoidCallback onSettle;

  @override
  Widget build(BuildContext context) {
    final total = chosen.fold(0, (sum, debt) => sum + debt.remaining);
    return Material(
      color: NasehColors.bgSurface,
      elevation: 8,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
          child: NasehButton(
            label:
                'سدد المحدد (${formatCount(chosen.length)}) · ${formatMoney(total)}',
            variant: NasehButtonVariant.brand,
            icon: Lucide.check,
            onPressed: onSettle,
          ),
        ),
      ),
    );
  }
}

class _EmptyDebts extends StatelessWidget {
  const _EmptyDebts({required this.direction});

  final DebtDirection direction;

  @override
  Widget build(BuildContext context) {
    final lent = direction == DebtDirection.lent;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: NasehColors.brand50,
                  borderRadius: BorderRadius.circular(NasehRadius.md),
                ),
                child: const LucideIcon(
                  Lucide.users,
                  color: NasehColors.brand600,
                ),
              ),
              const SizedBox(height: 14),
              Text(
                lent ? 'مفيش حد مديونلك' : 'مفيش عليك ديون',
                style: NasehTextStyles.h3,
              ),
              const SizedBox(height: 6),
              Text(
                lent
                    ? 'سجّل اللي سلّفته لحد، وهنفكّرك بيه.'
                    : 'سجّل اللي استلفته عشان ما تنساش ترجّعه.',
                textAlign: TextAlign.center,
                style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
