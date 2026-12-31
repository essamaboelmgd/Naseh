import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../home/presentation/home_shell.dart';
import '../application/app_sections.dart';
import '../application/section_search.dart';
import 'section_tiles.dart';

/// The «الأقسام» tab: every page of the app one tap away, with a search.
class SectionsScreen extends ConsumerStatefulWidget {
  const SectionsScreen({super.key});

  @override
  ConsumerState<SectionsScreen> createState() => _SectionsScreenState();
}

class _SectionsScreenState extends ConsumerState<SectionsScreen> {
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _open(AppSection section) {
    FocusScope.of(context).unfocus();
    _search.clear();
    section.open(context);
  }

  @override
  Widget build(BuildContext context) {
    // The tour points at the whole list, so it starts from an empty search.
    ref.listen(appTourProvider, (before, now) {
      if (before == null && now != null) _search.clear();
    });
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
          child: ListenableBuilder(
            listenable: _search,
            builder: (context, _) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                const PageHeader(title: 'الأقسام'),
                _SearchField(
                  key: AppTourAnchors.sectionsSearch,
                  controller: _search,
                ),
                ..._results(_search.text),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _results(String query) {
    final groups = searchSections([
      ...sectionGroups,
      if (query.trim().isNotEmpty) searchOnlyGroup,
    ], query);
    final showPlan = matchesSection(planSection, query);
    if (groups.isEmpty && !showPlan) {
      return [_NoResults(onClear: _search.clear)];
    }
    final labels = [
      for (final group in sectionGroups)
        for (final section in group.sections) section.label,
    ];
    return [
      if (showPlan) PlanSectionCard(onOpen: _open),
      for (final group in groups)
        SectionGroupTiles(
          key: group.title == moneyGroupTitle
              ? AppTourAnchors.sectionsMoney
              : ValueKey('group-${group.title}'),
          group: group,
          labels: labels,
          onOpen: _open,
          tileKeys: {netWorthSectionId: AppTourAnchors.netWorth},
        ),
    ];
  }
}

class _SearchField extends StatelessWidget {
  const _SearchField({super.key, required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    OutlineInputBorder border(Color color) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(NasehShape.field),
      borderSide: BorderSide(color: color),
    );
    return TextField(
      controller: controller,
      textInputAction: TextInputAction.search,
      style: NasehType.body,
      decoration: InputDecoration(
        hintText: nasehTranslate(context, 'دوّر على أي قسم'),
        fillColor: palette.surface,
        constraints: const BoxConstraints(minHeight: 48),
        contentPadding: const EdgeInsets.symmetric(vertical: 12),
        enabledBorder: border(palette.line),
        focusedBorder: border(NasehColors.brand500),
        prefixIcon: Padding(
          padding: const EdgeInsetsDirectional.only(start: 16, end: 10),
          child: LucideIcon(Lucide.search, size: 20, color: palette.subtle),
        ),
        prefixIconConstraints: const BoxConstraints(),
        suffixIcon: controller.text.isEmpty
            ? null
            : IconButton(
                tooltip: nasehTranslate(context, 'امسح البحث'),
                onPressed: controller.clear,
                icon: LucideIcon(Lucide.close, size: 18, color: palette.muted),
              ),
      ),
    );
  }
}

class _NoResults extends StatelessWidget {
  const _NoResults({required this.onClear});

  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: EmptyState(
      icon: Lucide.search,
      title: 'مفيش قسم بالاسم ده',
      body: 'جرّب كلمة تانية زي «ديون» أو «دهب»، أو ارجع لكل الأقسام.',
      action: NasehButton(
        label: 'كل الأقسام',
        variant: NasehButtonVariant.secondary,
        onPressed: onClear,
      ),
    ),
  );
}
