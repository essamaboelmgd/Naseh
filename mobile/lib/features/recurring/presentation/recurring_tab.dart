import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/recurring_form.dart';
import '../application/recurring_groups.dart';
import 'recurring_sheet.dart';
import 'recurring_tile.dart';
import 'recurring_style.dart';

const _maxSuggestionRows = 3;

class RecurringTab extends ConsumerStatefulWidget {
  const RecurringTab({super.key});

  @override
  ConsumerState<RecurringTab> createState() => _RecurringTabState();
}

class _RecurringTabState extends ConsumerState<RecurringTab> {
  RecurringKind? _kind;

  @override
  Widget build(BuildContext context) {
    final provider = recurringListProvider(_kind);
    final async = ref.watch(provider);
    final data = async.value;

    return RefreshIndicator(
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
          _KindFilter(
            selected: _kind,
            onSelected: (kind) => setState(() => _kind = kind),
          ),
          const SizedBox(height: 16),
          if (_kind == null) const _SuggestionsBanner(),
          if (data == null)
            AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(provider),
            )
          else ...[
            _SummaryCard(summary: data.summary),
            const SizedBox(height: 16),
            ..._sections(data),
            NasehButton(
              label: 'دفعة جديدة',
              variant: NasehButtonVariant.secondary,
              icon: Icons.add,
              onPressed: () => showRecurringSheet(context),
            ),
          ],
        ],
      ),
    );
  }

  List<Widget> _sections(RecurringList data) {
    final groups = groupRecurring(data.items);
    if (groups.isEmpty) return const [_EmptyRecurring()];
    return [
      _Section(
        title: 'متأخر',
        color: NasehColors.danger500,
        items: groups.overdue,
      ),
      _Section(title: 'الأسبوع ده', items: groups.thisWeek),
      _Section(title: 'بعدين', items: groups.later),
      _Section(title: 'خلصت', items: groups.finished),
    ];
  }
}

class _KindFilter extends StatelessWidget {
  const _KindFilter({required this.selected, required this.onSelected});

  final RecurringKind? selected;
  final ValueChanged<RecurringKind?> onSelected;

  @override
  Widget build(BuildContext context) {
    final options = <(RecurringKind?, String)>[
      (null, 'الكل'),
      for (final kind in RecurringKind.values)
        (kind, recurringKindPlurals[kind]!),
    ];
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final (kind, label) in options) ...[
            ChoiceChip(
              label: Text(label),
              selected: kind == selected,
              showCheckmark: false,
              onSelected: (_) => onSelected(kind),
              selectedColor: NasehColors.ink900,
              backgroundColor: NasehColors.bgSurface,
              side: BorderSide(
                color: kind == selected
                    ? NasehColors.ink900
                    : NasehColors.lineDefault,
              ),
              shape: const StadiumBorder(),
              labelStyle: NasehTextStyles.captionMedium.copyWith(
                color: kind == selected ? Colors.white : NasehColors.ink900,
              ),
            ),
            const SizedBox(width: 8),
          ],
        ],
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.summary});

  final RecurringSummary summary;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'بتدفع كل شهر',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
            const SizedBox(height: 4),
            MoneyText(summary.monthlyTotal, style: NasehTextStyles.numberL),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _Stat(
                    label: 'متأخر',
                    value: formatCount(summary.overdueCount),
                    color: summary.overdueCount > 0
                        ? NasehColors.danger500
                        : NasehColors.ink900,
                  ),
                ),
                Expanded(
                  child: _Stat(
                    label: 'الأسبوع ده',
                    value: formatCount(summary.dueThisWeek),
                    color: NasehColors.ink900,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value, required this.color});

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
        Text(value, style: NasehTextStyles.numberM.copyWith(color: color)),
      ],
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.items, this.color});

  final String title;
  final List<Recurring> items;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '$title (${formatCount(items.length)})',
                style: NasehTextStyles.h3.copyWith(color: color),
              ),
              const SizedBox(height: 4),
              for (final item in items) RecurringTile(item: item),
            ],
          ),
        ),
      ),
    );
  }
}

class _SuggestionsBanner extends ConsumerWidget {
  const _SuggestionsBanner();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final suggestions = ref.watch(recurringSuggestionsProvider).value;
    if (suggestions == null || suggestions.isEmpty) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        color: NasehColors.brand50,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(
                    Icons.auto_awesome_outlined,
                    color: NasehColors.brand600,
                  ),
                  SizedBox(width: 8),
                  Text('لقينا اشتراكات بتتكرر', style: NasehTextStyles.h3),
                ],
              ),
              const SizedBox(height: 8),
              for (final suggestion in suggestions.take(_maxSuggestionRows))
                _SuggestionRow(suggestion: suggestion),
            ],
          ),
        ),
      ),
    );
  }
}

class _SuggestionRow extends StatelessWidget {
  const _SuggestionRow({required this.suggestion});

  final RecurringSuggestion suggestion;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(suggestion.name, style: NasehTextStyles.bodyStrong),
              Text(
                '${formatMoney(suggestion.amount, currency: suggestion.currency)}'
                ' · ${frequencyLabels[suggestion.frequency]}',
                style: NasehTextStyles.caption.copyWith(
                  color: NasehColors.ink600,
                ),
              ),
            ],
          ),
        ),
        TextButton(
          onPressed: () => showRecurringSheet(
            context,
            prefill: RecurringForm.suggested(suggestion),
          ),
          child: const Text('تابعها'),
        ),
      ],
    );
  }
}

class _EmptyRecurring extends StatelessWidget {
  const _EmptyRecurring();

  @override
  Widget build(BuildContext context) {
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
                child: const Icon(
                  Icons.event_repeat_outlined,
                  color: NasehColors.brand600,
                ),
              ),
              const SizedBox(height: 14),
              const Text('مفيش مدفوعات متكررة', style: NasehTextStyles.h3),
              const SizedBox(height: 6),
              Text(
                'ضيف الفواتير والاشتراكات والأقساط، وهنفكّرك قبل ميعادها.',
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
