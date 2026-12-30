import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'category_sheet.dart';

Future<void> openCategories(
  BuildContext context, {
  CategoryKind kind = CategoryKind.expense,
}) => Navigator.of(context, rootNavigator: true).push<void>(
  MaterialPageRoute(builder: (_) => CategoriesScreen(initialKind: kind)),
);

class CategoriesScreen extends ConsumerStatefulWidget {
  const CategoriesScreen({super.key, this.initialKind = CategoryKind.expense});

  final CategoryKind initialKind;

  @override
  ConsumerState<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends ConsumerState<CategoriesScreen> {
  late CategoryKind _kind = widget.initialKind;

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(categoriesProvider);
    final categories = async.value;
    return Scaffold(
      appBar: NasehAppBar(title: tr('الفئات', 'Categories')),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            NasehSegments<CategoryKind>(
              options: {
                CategoryKind.expense: tr('مصروف', 'Expense'),
                CategoryKind.income: tr('دخل', 'Income'),
              },
              selected: _kind,
              onSelected: (kind) => setState(() => _kind = kind),
            ),
            const SizedBox(height: 16),
            if (categories == null)
              AsyncBody(
                error: async.hasError ? errorMessage(async.error!) : null,
                onRetry: () => ref.invalidate(categoriesProvider),
              )
            else ...[
              ..._rows(categories),
              const SizedBox(height: 8),
              NasehButton(
                label: tr('ضيف فئة', 'Add category'),
                icon: Lucide.plus,
                onPressed: () =>
                    showCategorySheet(context, kind: _kind, all: categories),
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// Each category followed by its subcategories.
  List<Widget> _rows(List<Category> all) {
    final ofKind = [
      for (final category in all)
        if (category.kind == _kind) category,
    ];
    final ids = {for (final category in ofKind) category.id};
    return [
      for (final parent in ofKind)
        if (!ids.contains(parent.parentId)) ...[
          _row(parent, all),
          for (final child in ofKind)
            if (child.parentId == parent.id) _row(child, all, child: true),
        ],
    ];
  }

  Widget _row(Category category, List<Category> all, {bool child = false}) {
    final tone = toneColors(category.ref.tone);
    final palette = NasehPalette.of(context);
    return Padding(
      padding: EdgeInsetsDirectional.only(start: child ? 24 : 0, bottom: 8),
      child: Semantics(
        button: true,
        child: InkWell(
          borderRadius: BorderRadius.circular(NasehShape.card),
          onTap: () => showCategorySheet(
            context,
            kind: category.kind,
            all: all,
            editing: category,
          ),
          child: NasehCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              spacing: 12,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: context.tone(tone.background),
                    shape: BoxShape.circle,
                  ),
                  child: LucideIcon(
                    categoryIcon(category.ref.icon),
                    size: 20,
                    color: context.tone(tone.foreground),
                  ),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        category.ref.name,
                        style: NasehType.bodyStrong.copyWith(
                          color: palette.ink,
                        ),
                      ),
                      if (category.archived)
                        Text(
                          tr('مؤرشفة', 'Archived'),
                          style: NasehType.caption.copyWith(
                            color: palette.muted,
                          ),
                        ),
                    ],
                  ),
                ),
                if (!child)
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: tr(
                      'ضيف فئة فرعية في ${category.ref.name}',
                      'Add a subcategory to ${category.ref.name}',
                    ),
                    style: NasehIconStyle.soft,
                    size: 48,
                    onPressed: () => showCategorySheet(
                      context,
                      kind: category.kind,
                      all: all,
                      parent: category,
                    ),
                  ),
                LucideIcon(Lucide.edit, size: 18, color: palette.subtle),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
