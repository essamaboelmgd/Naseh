import 'dart:math' as math;

import 'package:flutter/services.dart' show SystemNavigator;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/chrome_text_scale.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/tour/tour_scope.dart';
import '../../../core/tour/tour_step.dart';
import '../../record/presentation/record_sheet.dart';

/// Space a tab's scroll view leaves at its end so the floating bar covers nothing.
const bottomNavClearance = 120.0;

/// How long the first back press on Home waits for a second one.
const exitConfirmWindow = Duration(seconds: 2);

/// The tab shell. Back pops what the user opened, then returns to Home, and on
/// Home asks for a second press before leaving the app.
class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key, required this.shell, this.onExit});

  final StatefulNavigationShell shell;

  /// Replaces closing the app, for tests.
  final VoidCallback? onExit;

  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  DateTime? _firstPress;
  var _settingsOpen = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _startTourOnce());
  }

  /// Offers the tour on Home only: someone who came in through a notification
  /// or a link sees what they opened, and the tour on their next start.
  Future<void> _startTourOnce() async {
    final seen = await ref.read(appTourSeenProvider.future);
    if (seen || !mounted) return;
    if (GoRouter.of(context).state.uri.path != '/') return;
    ref.read(appTourProvider.notifier).start();
  }

  /// Opens the screen the tour step is about, and closes settings when the
  /// tour moves away from it.
  void _showStep(AppTourState? tour) {
    final screen = tour?.current.screen;
    if (screen == TourScreen.settings) {
      if (!_settingsOpen) _openSettings();
      return;
    }
    if (_settingsOpen) {
      _settingsOpen = false;
      GoRouter.of(context).pop();
    }
    final location = screen?.location;
    if (location != null) {
      GoRouter.of(context).go(location);
      return;
    }
    final tab = screen?.tab;
    if (tab != null && tab != widget.shell.currentIndex) {
      widget.shell.goBranch(tab);
    }
  }

  Future<void> _openSettings() async {
    _settingsOpen = true;
    await context.push<void>('/settings');
    _settingsOpen = false;
  }

  void _open(int index) {
    widget.shell.goBranch(index, initialLocation: true);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) resetVisiblePageScroll(context);
    });
  }

  void _back() {
    if (widget.shell.currentIndex != 0) {
      widget.shell.goBranch(0);
      return;
    }
    final now = DateTime.now();
    final first = _firstPress;
    if (first != null && now.difference(first) <= exitConfirmWindow) {
      (widget.onExit ?? SystemNavigator.pop)();
      return;
    }
    _firstPress = now;
    final messenger = ScaffoldMessenger.of(context)..hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          nasehTranslate(context, 'اضغط تاني للخروج'),
          textAlign: TextAlign.center,
        ),
        duration: exitConfirmWindow,
        behavior: SnackBarBehavior.floating,
        margin: const EdgeInsets.fromLTRB(24, 0, 24, 110),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final shell = widget.shell;
    final nested = GoRouter.of(context).canPop();
    final tour = ref.watch(appTourProvider);
    final controller = ref.read(appTourProvider.notifier);
    ref.listen(appTourProvider, (_, next) => _showStep(next));
    return PopScope(
      canPop: nested && tour == null,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        tour == null ? _back() : controller.back();
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          Scaffold(
            extendBody: true,
            body: PageScrollBoundary(child: shell),
            bottomNavigationBar: NasehBottomNav(
              current: shell.currentIndex,
              onSelect: _open,
              onRecord: () => showRecordSheet(context),
            ),
          ),
          const TourLayer(onSettings: false),
        ],
      ),
    );
  }
}

/// Keeps each route's scroll position inside its own navigator page.
class PageScrollBoundary extends StatelessWidget {
  const PageScrollBoundary({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      PrimaryScrollController.none(child: child);
}

/// A retained tab can have a previous visit's offset; a new tab opening starts at top.
@visibleForTesting
void resetVisiblePageScroll(BuildContext context) {
  void visit(Element element) {
    if (element.widget case Offstage(:final offstage) when offstage) return;
    if (element case StatefulElement(
      :final state,
    ) when state is ScrollableState) {
      final scroll = state;
      if (scroll.position.hasPixels &&
          (scroll.axisDirection == AxisDirection.down ||
              scroll.axisDirection == AxisDirection.up)) {
        scroll.position.jumpTo(0);
      }
    }
    element.visitChildren(visit);
  }

  (context as Element).visitChildren(visit);
}

/// The floating bar of the design: four tabs around the record button.
class NasehBottomNav extends StatelessWidget {
  const NasehBottomNav({
    super.key,
    required this.current,
    required this.onSelect,
    required this.onRecord,
  });

  final int current;
  final ValueChanged<int> onSelect;
  final VoidCallback onRecord;

  static const _tabs = [
    (Lucide.home, 'الرئيسية'),
    (Lucide.list, 'العمليات'),
    (Lucide.grid, 'الأقسام'),
    (Lucide.chat, 'ناصح'),
  ];

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewPaddingOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(14, 0, 14, math.max(22, inset + 8)),
      child: Container(
        height: 68,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: BoxDecoration(
          color: NasehPalette.of(context).surface,
          borderRadius: BorderRadius.circular(30),
          border: Border.all(color: NasehPalette.of(context).line),
          boxShadow: NasehShadows.nav,
        ),
        child: Material(
          type: MaterialType.transparency,
          child: ChromeTextScale(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Expanded(child: _tab(context, 0)),
                Expanded(child: _tab(context, 1)),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: _RecordButton(onTap: onRecord),
                ),
                Expanded(child: _tab(context, 2)),
                Expanded(child: _tab(context, 3)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _tab(BuildContext context, int index) {
    final (icon, label) = _tabs[index];
    final selected = index == current;
    final palette = NasehPalette.of(context);
    final color = selected ? palette.ink : palette.subtle;
    return Semantics(
      key: switch (index) {
        2 => AppTourAnchors.sections,
        3 => AppTourAnchors.assistant,
        _ => null,
      },
      button: true,
      selected: selected,
      label: nasehTranslate(context, label),
      excludeSemantics: true,
      child: InkResponse(
        onTap: () => onSelect(index),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              LucideIcon(icon, size: 22, color: color),
              const SizedBox(height: 3),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: NasehText(
                    label,
                    maxLines: 1,
                    style: NasehType.micro.copyWith(
                      color: color,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RecordButton extends StatelessWidget {
  const _RecordButton({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: nasehTranslate(context, 'سجّل عملية'),
      excludeSemantics: true,
      child: Material(
        key: AppTourAnchors.record,
        color: NasehPalette.of(context).ink,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox.square(
            dimension: 54,
            child: Center(
              child: LucideIcon(
                Lucide.plus,
                size: 24,
                color: NasehPalette.of(context).onInk,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
