import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/format/format.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/transaction_filter.dart';
import '../../../core/tour/app_tour.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../../offline/application/transaction_outbox.dart';
import '../../offline/data/transaction_drafts.dart';
import '../../offline/presentation/pending_screen.dart';
import '../../offline/presentation/pending_tile.dart';

import '../application/group_by_day.dart';
import 'transaction_filters.dart';
import 'transaction_tile.dart';

const _searchDelay = Duration(milliseconds: 400);
const _loadMoreDistance = 400.0;

class TransactionsScreen extends ConsumerStatefulWidget {
  const TransactionsScreen({
    super.key,
    this.clock = DateTime.now,
    this.accountId,
    this.initialFrom,
    this.initialTo,
  });

  /// Narrows the list to one account.
  final String? accountId;
  final DateTime? initialFrom;
  final DateTime? initialTo;

  /// Decides which day is called today.
  final DateTime Function() clock;

  @override
  ConsumerState<TransactionsScreen> createState() => _TransactionsScreenState();
}

class _TransactionsScreenState extends ConsumerState<TransactionsScreen> {
  final _scroll = ScrollController();
  Timer? _debounce;
  late TransactionFilter _filter = TransactionFilter(
    accountId: widget.accountId,
    from: widget.initialFrom,
    to: widget.initialTo,
  );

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

  void _select(TransactionType? type) =>
      setState(() => _filter = _filter.copyWith(type: () => type));

  Future<void> _openFilter() async {
    final picked = await showTypeFilter(context, _filter.type);
    if (picked != null && mounted) _select(picked.type);
  }

  Future<void> _pickDateRange() async {
    final today = DateUtils.dateOnly(widget.clock());
    final from = _filter.from;
    final to = _filter.to;
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2000),
      lastDate: today,
      initialDateRange: from == null || to == null
          ? null
          : DateTimeRange(
              start: from,
              end: DateTime(to.year, to.month, to.day - 1),
            ),
    );
    if (!mounted || range == null) return;
    setState(
      () => _filter = _filter.copyWith(
        from: () => range.start,
        to: () => DateTime(range.end.year, range.end.month, range.end.day + 1),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final transactions = ref.watch(transactionsProvider(_filter));
    final list = transactions.value;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 14),
              child: Column(
                spacing: 14,
                children: [
                  PageHeader(
                    title: widget.accountId == null
                        ? tr('العمليات', 'Transactions')
                        : tr('عمليات الحساب', 'Account transactions'),
                    actions: [
                      NasehIconButton(
                        key: widget.accountId == null
                            ? AppTourAnchors.txFilter
                            : null,
                        icon: Lucide.filter,
                        tooltip: 'فلترة',
                        onPressed: _openFilter,
                      ),
                      NasehIconButton(
                        icon: Lucide.calendar,
                        tooltip: nasehTranslate(context, 'فلترة بالتاريخ'),
                        onPressed: _pickDateRange,
                      ),
                    ],
                  ),
                  if (_filter.from != null && _filter.to != null)
                    InputChip(
                      label: Text(
                        '${DateFormat.yMMMd(Localizations.localeOf(context).languageCode).format(_filter.from!)} – ${DateFormat.yMMMd(Localizations.localeOf(context).languageCode).format(DateTime(_filter.to!.year, _filter.to!.month, _filter.to!.day - 1))}',
                      ),
                      onDeleted: () => setState(
                        () => _filter = _filter.copyWith(
                          from: () => null,
                          to: () => null,
                        ),
                      ),
                    ),
                  TransactionSearchField(
                    key: widget.accountId == null
                        ? AppTourAnchors.txSearch
                        : null,
                    onChanged: _search,
                  ),
                  TypeChips(selected: _filter.type, onSelected: _select),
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
                          if (transactions.hasError && !_filter.isActive)
                            const _WaitingAlone(),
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
                        now: widget.clock(),
                        filtered: _filter.isActive,
                        controller: _scroll,
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _List extends ConsumerWidget {
  const _List({
    required this.list,
    required this.now,
    required this.filtered,
    required this.controller,
  });

  final TransactionList list;
  final DateTime now;
  final bool filtered;
  final ScrollController controller;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final groups = groupByDay(list.items);
    final waiting = filtered ? const <TransactionDraft>[] : _waitingItems(ref);
    final totals = {for (final day in list.days) day.date: day};
    final banner = list.history.hiddenCount > 0;

    final header = [
      TotalsTiles(totals: list.totals, filtered: filtered),
      if (waiting.isNotEmpty) _WaitingSection(items: waiting),
      if (banner) _HistoryBanner(history: list.history),
    ];
    const padding = EdgeInsets.fromLTRB(20, 0, 20, bottomNavClearance);

    if (groups.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: padding,
        children: [...header, _Empty(filtered: filtered)].map(_spaced).toList(),
      );
    }

    return ListView.builder(
      controller: controller,
      physics: const AlwaysScrollableScrollPhysics(),
      padding: padding,
      itemCount: header.length + groups.length + 1,
      itemBuilder: (context, index) {
        if (index < header.length) return _spaced(header[index]);
        final position = index - header.length;
        if (position == groups.length) {
          return list.loadingMore
              ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(child: CircularProgressIndicator()),
                )
              : const SizedBox.shrink();
        }
        return _spaced(
          _DaySection(
            group: groups[position],
            total: totals[dayKey(groups[position].day)],
            currency: list.totals.currency,
            now: now,
          ),
        );
      },
    );
  }

  static Widget _spaced(Widget child) =>
      Padding(padding: const EdgeInsets.only(bottom: 14), child: child);
}

List<TransactionDraft> _waitingItems(WidgetRef ref) => [
  for (final item
      in ref.watch(outboxItemsProvider).value ?? const <TransactionDraft>[])
    if (item.isWaiting) item,
];

/// What is waiting to be sent, shown even when the list itself cannot load.
class _WaitingAlone extends ConsumerWidget {
  const _WaitingAlone();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final waiting = _waitingItems(ref);
    if (waiting.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: _WaitingSection(items: waiting),
    );
  }
}

class _WaitingSection extends StatelessWidget {
  const _WaitingSection({required this.items});

  final List<TransactionDraft> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
          child: NasehText(
            'في انتظار الرفع',
            style: NasehType.captionMedium.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        ),
        NasehCard(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          onTap: () => Navigator.of(context, rootNavigator: true).push(
            MaterialPageRoute<void>(builder: (_) => const PendingScreen()),
          ),
          child: Column(
            children: [for (final item in items) PendingTile(draft: item)],
          ),
        ),
      ],
    );
  }
}

class _DaySection extends StatelessWidget {
  const _DaySection({
    required this.group,
    required this.total,
    required this.currency,
    required this.now,
  });

  final DayGroup group;

  /// The server's net for the whole day; null when it sent none.
  final DayTotals? total;
  final String currency;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  dayLabel(group.day, now: now),
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              if (total case final DayTotals day)
                MoneyText(
                  day.net,
                  currency: currency,
                  signed: true,
                  style: NasehType.captionMedium,
                  color: NasehPalette.of(context).muted,
                ),
            ],
          ),
        ),
        NasehCard(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          child: Column(
            children: [
              for (final transaction in group.items)
                TransactionTile(transaction: transaction),
            ],
          ),
        ),
      ],
    );
  }
}

class _HistoryBanner extends StatelessWidget {
  const _HistoryBanner({required this.history});

  final HistoryLimit history;

  @override
  Widget build(BuildContext context) {
    final count = formatCount(history.hiddenCount);
    final since = history.limitedFrom == null
        ? tr('90 يوم', '90 days')
        : formatPattern('d MMMM y', history.limitedFrom!.toLocal());

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.accent50),
        borderRadius: BorderRadius.circular(NasehShape.tile),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            tr(
              'فيه $count عملية أقدم من $since. الخطة المجانية بتعرض آخر 90 يوم.',
              'There are $count older transactions than $since. The free plan shows the last 90 days.',
            ),
            style: NasehType.captionMedium,
          ),
          TextButton(
            onPressed: () => context.push('/subscription'),
            style: TextButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: const Size(0, 32),
              foregroundColor: context.tone(NasehColors.brand600),
            ),
            child: const NasehText('عرض الكل'),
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
    return EmptyState(
      icon: filtered ? Lucide.search : Lucide.receipt,
      title: filtered
          ? tr('مفيش عمليات بالشروط دي', 'No transactions match these filters')
          : tr(
              'لسه مسجلتش ولا عملية',
              'You have not recorded any transactions yet',
            ),
      body: filtered
          ? tr(
              'جرّب تشيل فلتر أو تدوّر بكلمة تانية.',
              'Try removing a filter or searching for something else.',
            )
          : tr(
              'سجّل أول مصروف أو دخل، وهيظهر هنا بالتاريخ.',
              'Record your first expense or income and it will appear here by date.',
            ),
    );
  }
}
