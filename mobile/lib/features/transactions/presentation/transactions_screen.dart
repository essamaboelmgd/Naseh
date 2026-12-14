import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat, NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/transaction_filter.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../application/group_by_day.dart';
import 'transaction_tile.dart';

const _typeChips = <(TransactionType?, String)>[
  (null, 'الكل'),
  (TransactionType.expense, 'مصروفات'),
  (TransactionType.income, 'دخل'),
  (TransactionType.transfer, 'تحويلات'),
  (TransactionType.refund, 'استرجاع'),
];

const _searchDelay = Duration(milliseconds: 400);
const _loadMoreDistance = 400.0;

class TransactionsScreen extends ConsumerStatefulWidget {
  const TransactionsScreen({super.key});

  @override
  ConsumerState<TransactionsScreen> createState() => _TransactionsScreenState();
}

class _TransactionsScreenState extends ConsumerState<TransactionsScreen> {
  final _scroll = ScrollController();
  Timer? _debounce;
  TransactionFilter _filter = const TransactionFilter();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_maybeLoadMore);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scroll
      ..removeListener(_maybeLoadMore)
      ..dispose();
    super.dispose();
  }

  void _maybeLoadMore() {
    if (_scroll.position.extentAfter < _loadMoreDistance) {
      unawaited(ref.read(transactionsProvider(_filter).notifier).loadMore());
    }
  }

  void _search(String text) {
    _debounce?.cancel();
    _debounce = Timer(_searchDelay, () {
      setState(() => _filter = _filter.copyWith(query: text));
    });
  }

  @override
  Widget build(BuildContext context) {
    final transactions = ref.watch(transactionsProvider(_filter));
    final list = transactions.value;

    return Scaffold(
      appBar: AppBar(),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const TabHeader(
                  title: 'العمليات',
                  subtitle: 'كل فلوس دخلت أو خرجت، بالتاريخ.',
                ),
                _TypeChips(
                  selected: _filter.type,
                  onSelected: (type) => setState(
                    () => _filter = _filter.copyWith(type: () => type),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  onChanged: _search,
                  textInputAction: TextInputAction.search,
                  decoration: const InputDecoration(
                    hintText: 'دوّر بالاسم أو الملاحظة أو المبلغ',
                    prefixIcon: Icon(Icons.search),
                  ),
                ),
                const SizedBox(height: 12),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(transactionsProvider(_filter));
                await ref
                    .read(transactionsProvider(_filter).future)
                    .then<void>((_) {}, onError: (Object _) {});
              },
              child: list == null
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: [
                        AsyncBody(
                          error: transactions.hasError
                              ? errorMessage(transactions.error!)
                              : null,
                          onRetry: () =>
                              ref.invalidate(transactionsProvider(_filter)),
                        ),
                      ],
                    )
                  : _List(
                      list: list,
                      filtered: _filter.isActive,
                      controller: _scroll,
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TypeChips extends StatelessWidget {
  const _TypeChips({required this.selected, required this.onSelected});

  final TransactionType? selected;
  final ValueChanged<TransactionType?> onSelected;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 40,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _typeChips.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (_, index) {
          final (type, label) = _typeChips[index];
          final active = type == selected;
          return ChoiceChip(
            label: Text(label),
            selected: active,
            showCheckmark: false,
            onSelected: (_) => onSelected(type),
            selectedColor: NasehColors.ink900,
            backgroundColor: NasehColors.bgSurface,
            side: BorderSide(
              color: active ? NasehColors.ink900 : NasehColors.lineDefault,
            ),
            shape: const StadiumBorder(),
            labelStyle: NasehTextStyles.captionMedium.copyWith(
              color: active ? Colors.white : NasehColors.ink600,
            ),
          );
        },
      ),
    );
  }
}

class _List extends StatelessWidget {
  const _List({
    required this.list,
    required this.filtered,
    required this.controller,
  });

  final TransactionList list;
  final bool filtered;
  final ScrollController controller;

  @override
  Widget build(BuildContext context) {
    final groups = groupByDay(list.items);
    final banner = list.history.hiddenCount > 0;

    if (groups.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
        children: [
          if (banner) _HistoryBanner(history: list.history),
          _Empty(filtered: filtered),
        ],
      );
    }

    return ListView.builder(
      controller: controller,
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
      itemCount: groups.length + 1 + (banner ? 1 : 0),
      itemBuilder: (context, index) {
        if (banner && index == 0) return _HistoryBanner(history: list.history);
        final position = banner ? index - 1 : index;
        if (position == groups.length) {
          return list.loadingMore
              ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(child: CircularProgressIndicator()),
                )
              : const SizedBox.shrink();
        }
        return _DaySection(group: groups[position]);
      },
    );
  }
}

class _DaySection extends StatelessWidget {
  const _DaySection({required this.group});

  final DayGroup group;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 4, 4, 8),
            child: Text(
              dayLabel(group.day),
              style: NasehTextStyles.captionMedium.copyWith(
                color: NasehColors.ink600,
              ),
            ),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Column(
                children: [
                  for (final transaction in group.items)
                    TransactionTile(transaction: transaction),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HistoryBanner extends StatelessWidget {
  const _HistoryBanner({required this.history});

  final HistoryLimit history;

  @override
  Widget build(BuildContext context) {
    final count = NumberFormat.decimalPattern(
      'ar_EG',
    ).format(history.hiddenCount);
    final since = history.limitedFrom == null
        ? '٩٠ يوم'
        : DateFormat(
            'd MMMM y',
            'ar_EG',
          ).format(history.limitedFrom!.toLocal());

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NasehColors.accent50,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'فيه $count عملية أقدم من $since. الخطة المجانية بتعرض آخر ٩٠ يوم.',
            style: NasehTextStyles.captionMedium,
          ),
          TextButton(
            onPressed: () => context.push('/subscription'),
            style: TextButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: const Size(0, 32),
              foregroundColor: NasehColors.brand600,
            ),
            child: const Text('اعرض كل التاريخ'),
          ),
        ],
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.filtered});

  final bool filtered;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 16),
      child: Column(
        children: [
          Text(
            filtered ? 'مفيش عمليات بالشروط دي' : 'لسه مسجلتش ولا عملية',
            style: NasehTextStyles.h3,
          ),
          const SizedBox(height: 6),
          Text(
            filtered
                ? 'جرّب تشيل فلتر أو تدوّر بكلمة تانية.'
                : 'سجّل أول مصروف أو دخل، وهيظهر هنا بالتاريخ.',
            textAlign: TextAlign.center,
            style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
          ),
        ],
      ),
    );
  }
}
