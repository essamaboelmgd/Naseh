import 'dart:math' as math;

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../record/presentation/record_sheet.dart';

/// Space a tab's scroll view leaves at its end so the floating bar covers nothing.
const bottomNavClearance = 120.0;

class HomeShell extends StatelessWidget {
  const HomeShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  void _open(int index) =>
      shell.goBranch(index, initialLocation: index == shell.currentIndex);

  @override
  Widget build(BuildContext context) {
    final canPop = shell.currentIndex == 0 || GoRouter.of(context).canPop();
    return PopScope(
      canPop: canPop,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && !canPop) shell.goBranch(0);
      },
      child: Scaffold(
        extendBody: true,
        body: shell,
        bottomNavigationBar: NasehBottomNav(
          current: shell.currentIndex,
          onSelect: _open,
          onRecord: () => showRecordSheet(context),
        ),
      ),
    );
  }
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
    (Lucide.target, 'الخطة'),
    (Lucide.chat, 'ناصح'),
  ];

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewPaddingOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(18, 0, 18, math.max(22, inset + 8)),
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
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Expanded(child: _tab(context, 0)),
              Expanded(child: _tab(context, 1)),
              _RecordButton(onTap: onRecord),
              Expanded(child: _tab(context, 2)),
              Expanded(child: _tab(context, 3)),
            ],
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
              NasehText(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: NasehType.micro.copyWith(
                  color: color,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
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
        color: NasehPalette.of(context).ink,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox.square(
            dimension: 50,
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
