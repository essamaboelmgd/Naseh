import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../application/recurring_groups.dart';
import 'recurring_form_screen.dart';
import 'recurring_strip.dart';
import 'recurring_suggestions.dart';
import 'recurring_style.dart';
import 'recurring_tile.dart';

/// Bills, subscriptions and installments, soonest first.
class ObligationsScreen extends ConsumerStatefulWidget {
  const ObligationsScreen({super.key, this.clock = DateTime.now});

  final DateTime Function() clock;

  @override
  ConsumerState<ObligationsScreen> createState() => _ObligationsScreenState();
}

class _ObligationsScreenState extends ConsumerState<ObligationsScreen> {
  RecurringKind? _kind;

  @override
  Widget build(BuildContext context) {
    final provider = recurringListProvider(_kind);
    final async = ref.watch(provider);
    final data = async.value;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(provider);
            await ref
                .read(provider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'الالتزامات والاشتراكات',
                actions: [
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'دفعة جديدة',
                    style: NasehIconStyle.ink,
                    onPressed: () => showRecurringForm(context),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (data == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(provider),
                )
              else
                ..._content(data),
              const SizedBox(height: 14),
              _KindFilter(
                selected: _kind,
                onSelected: (kind) => setState(() => _kind = kind),
              ),
              if (_kind == null) const RecurringSuggestions(),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _content(RecurringList data) {
    final groups = groupRecurring(data.items);
    if (groups.isEmpty) return [const _EmptyRecurring()];
    final today = widget.clock();
    final items = [
      ...groups.overdue,
      ...groups.thisWeek,
      ...groups.later,
      ...groups.finished,
    ];
    return [
      _SummaryCard(summary: data.summary),
      const SizedBox(height: 14),
      RecurringStrip(today: today, items: data.items),
      const SizedBox(height: 14),
      NasehCard(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        child: Column(
          children: [
            for (final item in items) RecurringTile(item: item, now: today),
          ],
        ),
      ),
    ];
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.summary});

  final RecurringSummary summary;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      radius: NasehShape.dialog,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 6,
        children: [
          Row(
            spacing: 6,
            children: [
              Expanded(
                child: NasehText(
                  'بتدفع كل شهر',
                  style: NasehType.body.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              if (summary.overdueCount > 0)
                StatusPill(
                  label: tr(
                    'متأخر ${formatCount(summary.overdueCount)}',
                    '${formatCount(summary.overdueCount)} overdue',
                  ),
                  color: context.tone(NasehColors.danger500),
                  background: context.tone(NasehColors.danger50),
                ),
              if (summary.dueThisWeek > 0)
                StatusPill(
                  label: summary.dueThisWeek == 1
                      ? tr('واحد قرّب', '1 due soon')
                      : tr(
                          '${formatCount(summary.dueThisWeek)} قربوا',
                          '${formatCount(summary.dueThisWeek)} due soon',
                        ),
                  color: NasehColors.warning500,
                  background: context.tone(NasehColors.warning50),
                  icon: Lucide.clock,
                ),
            ],
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: 6,
            children: [
              Text(
                formatAmount(summary.monthlyTotal),
                textDirection: TextDirection.ltr,
                style: NasehType.numberL,
              ),
              Text(
                currencyLabel('EGP'),
                style: NasehType.captionMedium.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
          if (summary.monthlyTotal > 0) ...[
            const SizedBox(height: 4),
            ShareBar(
              key: const ValueKey('paid-bar'),
              share: summary.paidThisMonth * 100 / summary.monthlyTotal,
              color: NasehColors.brand500,
              height: 8,
            ),
            Text(
              tr(
                'دفعت ${formatAmount(summary.paidThisMonth)} من ${formatAmount(summary.monthlyTotal)}',
                'Paid ${formatAmount(summary.paidThisMonth)} of ${formatAmount(summary.monthlyTotal)}',
              ),
              style: NasehType.captionMedium.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Narrows the list to one kind.
class _KindFilter extends StatelessWidget {
  const _KindFilter({required this.selected, required this.onSelected});

  final RecurringKind? selected;
  final ValueChanged<RecurringKind?> onSelected;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        NasehChip(
          label: 'الكل',
          selected: selected == null,
          onTap: () => onSelected(null),
        ),
        for (final kind in RecurringKind.values)
          NasehChip(
            label: recurringKindPlurals[kind]!,
            selected: selected == kind,
            onTap: () => onSelected(kind),
          ),
      ],
    );
  }
}

class _EmptyRecurring extends StatelessWidget {
  const _EmptyRecurring();

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Lucide.repeat,
      title: 'مفيش مدفوعات متكررة',
      body: 'ضيف الفواتير والاشتراكات والأقساط، وهنفكّرك قبل ميعادها.',
      action: NasehButton(
        label: 'دفعة جديدة',
        icon: Lucide.plus,
        onPressed: () => showRecurringForm(context),
      ),
    );
  }
}
