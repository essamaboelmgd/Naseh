import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/habit_ticks.dart';
import '../data/habits_repository.dart';
import 'habit_actions.dart';
import 'habit_day_strip.dart';
import 'habit_details_screen.dart';
import 'habit_empty.dart';
import 'habit_form.dart';
import 'habit_list.dart';
import 'habit_month.dart';
import 'habit_reorder.dart';
import 'habit_summary_card.dart';
import 'habit_text.dart';

class HabitsScreen extends ConsumerStatefulWidget {
  const HabitsScreen({super.key});

  @override
  ConsumerState<HabitsScreen> createState() => _HabitsState();
}

class _HabitsState extends ConsumerState<HabitsScreen> {
  String? _month;
  String? _day;
  HabitMonth? _last;
  bool _ordering = false;
  bool _adding = false;
  late final AppLifecycleListener _lifecycle;
  Timer? _midnight;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _reload);
    _awaitTomorrow();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    _midnight?.cancel();
    super.dispose();
  }

  /// The server says which day is today, so a new day is a new month to read.
  void _reload() {
    ref.invalidate(habitMonthProvider);
    _awaitTomorrow();
  }

  void _awaitTomorrow() {
    final now = DateTime.now();
    _midnight?.cancel();
    _midnight = Timer(
      DateTime(now.year, now.month, now.day + 1, 0, 1).difference(now),
      _reload,
    );
  }

  Future<void> _add(String today) async {
    final saved = await showHabitForm(context, today: today);
    if (saved == true && mounted) ref.invalidate(habitMonthProvider);
  }

  Future<void> _suggest(String icon, String title) async {
    if (_adding) return;
    setState(() => _adding = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(habitsRepositoryProvider).add({
        'title': title,
        'icon': icon,
      });
      // Held until the month shows it, so it cannot be added a second time.
      if (mounted) await _refresh();
    } catch (error) {
      showHabitError(messenger, errorMessage(error));
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _refresh() async {
    ref.invalidate(habitMonthProvider);
    await ref
        .read(habitMonthProvider(_month).future)
        .then<void>((_) {}, onError: (Object _) {});
  }

  void _open(Habit habit) => Navigator.of(context, rootNavigator: true).push(
    MaterialPageRoute<void>(
      builder: (_) => HabitDetailsScreen(id: habit.id, month: _month),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(habitMonthProvider(_month));
    ref.watch(habitTicksProvider);
    final data = _last = async.value ?? _last;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: _ordering && data != null
                ? HabitReorder(
                    habits: data.habits,
                    onDone: () => setState(() => _ordering = false),
                  )
                : RefreshIndicator(
                    onRefresh: _refresh,
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(20, 4, 20, 40),
                      children: [
                        _header(data),
                        const SizedBox(height: 14),
                        if (async.hasError && data != null) ...[
                          ErrorText(errorMessage(async.error!)),
                          const SizedBox(height: 8),
                          NasehButton(
                            label: tr('حاول تاني', 'Try again'),
                            variant: NasehButtonVariant.secondary,
                            size: NasehButtonSize.medium,
                            onPressed: () => ref.invalidate(habitMonthProvider),
                          ),
                          const SizedBox(height: 14),
                        ],
                        if (data == null)
                          AsyncBody(
                            error: async.hasError
                                ? errorMessage(async.error!)
                                : null,
                            onRetry: () => ref.invalidate(habitMonthProvider),
                          )
                        else
                          ..._content(
                            data,
                            loading: !async.hasValue && !async.hasError,
                            failed: async.hasError,
                          ),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }

  Widget _header(HabitMonth? data) => Row(
    spacing: 10,
    children: [
      if (Navigator.of(context).canPop())
        NasehIconButton(
          icon: Directionality.of(context) == TextDirection.rtl
              ? Lucide.chevronRight
              : Lucide.chevronLeft,
          tooltip: 'رجوع',
          size: 48,
          onPressed: () => Navigator.of(context).maybePop(),
        ),
      Expanded(
        child: PageHeader(title: tr('العادات', 'Habits'), showBack: false),
      ),
      if (data != null)
        NasehIconButton(
          icon: Lucide.plus,
          tooltip: tr('عادة جديدة', 'New habit'),
          style: NasehIconStyle.ink,
          size: 48,
          onPressed: () => _add(data.today),
        ),
    ],
  );

  List<Widget> _content(
    HabitMonth data, {
    required bool loading,
    required bool failed,
  }) {
    if (data.habits.isEmpty) {
      return [
        HabitEmpty(
          // A month that failed to reload may not show what was just added.
          busy: _adding || failed,
          onSuggestion: _suggest,
          onAdd: () => _add(data.today),
        ),
      ];
    }
    final open = data.days
        .where((day) => day.date.compareTo(data.today) <= 0)
        .lastOrNull
        ?.date;
    final picked = _day;
    final selected = picked != null && picked.startsWith(data.month)
        ? picked
        : open;
    void select(String date) => setState(() => _day = date);
    return [
      if (loading) const LinearProgressIndicator(),
      HabitSummaryCard(data: data),
      const SizedBox(height: 14),
      HabitDayStrip(data: data, selected: selected, onSelect: select),
      const SizedBox(height: 14),
      HabitList(
        data: data,
        date: selected,
        month: _month,
        onOpen: _open,
        onOrder: () => setState(() => _ordering = true),
      ),
      const SizedBox(height: 14),
      HabitHeatMap(
        data: data,
        selected: selected,
        onSelect: select,
        onShift: (by) => setState(() {
          _day = null;
          _month = shiftMonth(data.month, by);
        }),
      ),
      const SizedBox(height: 14),
      HabitBars(habits: data.habits),
    ];
  }
}
