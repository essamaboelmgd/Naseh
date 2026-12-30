import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../../wealth/presentation/form_sheet.dart';

/// The icons and tones the API accepts.
const _icons = [
  'food',
  'cart',
  'bag',
  'car',
  'bolt',
  'home',
  'heart',
  'book',
  'game',
  'phone',
  'gift',
  'repeat',
  'receipt',
  'dots',
  'bank',
  'briefcase',
  'chart',
  'coffee',
  'plane',
  'shirt',
  'baby',
  'paw',
  'tools',
  'sparkles',
];
const _tones = [
  'green',
  'blue',
  'orange',
  'amber',
  'pink',
  'violet',
  'teal',
  'red',
  'gray',
];

Map<String, String> get _iconNames => {
  'food': tr('أكل', 'Food'),
  'cart': tr('عربة تسوق', 'Cart'),
  'bag': tr('شنطة', 'Bag'),
  'car': tr('عربية', 'Car'),
  'bolt': tr('كهربا', 'Power'),
  'home': tr('بيت', 'Home'),
  'heart': tr('قلب', 'Heart'),
  'book': tr('كتاب', 'Book'),
  'game': tr('لعب', 'Games'),
  'phone': tr('موبايل', 'Phone'),
  'gift': tr('هدية', 'Gift'),
  'repeat': tr('تكرار', 'Repeat'),
  'receipt': tr('إيصال', 'Receipt'),
  'dots': tr('نقط', 'Dots'),
  'bank': tr('بنك', 'Bank'),
  'briefcase': tr('شنطة شغل', 'Briefcase'),
  'chart': tr('رسم بياني', 'Chart'),
  'coffee': tr('قهوة', 'Coffee'),
  'plane': tr('سفر', 'Travel'),
  'shirt': tr('لبس', 'Clothes'),
  'baby': tr('أطفال', 'Baby'),
  'paw': tr('حيوانات', 'Pets'),
  'tools': tr('صيانة', 'Tools'),
  'sparkles': tr('لمعة', 'Sparkles'),
};

Map<String, String> get _toneNames => {
  'green': tr('أخضر', 'Green'),
  'blue': tr('أزرق', 'Blue'),
  'orange': tr('برتقالي', 'Orange'),
  'amber': tr('كهرماني', 'Amber'),
  'pink': tr('وردي', 'Pink'),
  'violet': tr('بنفسجي', 'Violet'),
  'teal': tr('تركواز', 'Teal'),
  'red': tr('أحمر', 'Red'),
  'gray': tr('رمادي', 'Grey'),
};

/// Adds a category of [kind], under [parent] when given, or changes [editing].
Future<void> showCategorySheet(
  BuildContext context, {
  required CategoryKind kind,
  required List<Category> all,
  Category? editing,
  Category? parent,
}) => showFormSheet<void>(
  context,
  (_) => _CategorySheet(kind: kind, all: all, editing: editing, parent: parent),
);

/// What the server does on delete, said before it happens.
String categoryDeleteMessage(Category category, List<Category> all) {
  final target = all.firstWhere(
    (other) => category.parentId != null
        ? other.id == category.parentId
        : other.kind == category.kind &&
              other.key ==
                  (category.kind == CategoryKind.expense
                      ? 'other_expense'
                      : 'other_income'),
    orElse: () => category,
  );
  final name = target == category ? tr('أخرى', 'Other') : target.ref.name;
  final children = [
    for (final other in all)
      if (other.parentId == category.id) other.ref.name,
  ];
  return [
    tr(
      'عمليات «${category.ref.name}» هتتنقل لـ«$name».',
      'Transactions in “${category.ref.name}” will move to “$name”.',
    ),
    if (children.isNotEmpty)
      tr(
        'فئاتها الفرعية (${children.join('، ')}) هتتمسح كمان، وعملياتها هتتنقل لـ«$name».',
        'Its subcategories (${children.join(', ')}) are deleted too, and their transactions move to “$name”.',
      ),
    tr(
      'هتتشال من الميزانيات، والمدفوعات المتكررة والفواتير المقسّمة بتاعتها هتفضل من غير فئة.',
      'It is removed from budgets, and its recurring payments and split bills are left without a category.',
    ),
  ].join('\n');
}

class _CategorySheet extends ConsumerStatefulWidget {
  const _CategorySheet({
    required this.kind,
    required this.all,
    this.editing,
    this.parent,
  });

  final CategoryKind kind;
  final List<Category> all;
  final Category? editing;
  final Category? parent;

  @override
  ConsumerState<_CategorySheet> createState() => _CategorySheetState();
}

class _CategorySheetState extends ConsumerState<_CategorySheet> {
  late final _name = TextEditingController(text: widget.editing?.ref.name);
  late String _icon =
      widget.editing?.ref.icon ?? widget.parent?.ref.icon ?? 'dots';
  late String _tone =
      widget.editing?.ref.tone ?? widget.parent?.ref.tone ?? 'green';
  late bool _archived = widget.editing?.archived ?? false;
  String? _error;
  String? _serverError;
  bool _saving = false;

  Category? get _editing => widget.editing;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final name = _name.text.trim();
    setState(() {
      _error = name.isEmpty
          ? tr('اكتب اسم الفئة.', 'Enter the category’s name.')
          : null;
      _serverError = null;
    });
    if (name.isEmpty) return;
    final editing = _editing;
    // A default category shows translated, so an untouched name is not sent.
    final body = {
      if (name != editing?.ref.name) 'name': name,
      if (_icon != editing?.ref.icon) 'icon': _icon,
      if (_tone != editing?.ref.tone) 'tone': _tone,
      if (editing == null) 'kind': widget.kind.api,
      if (widget.parent case final parent? when editing == null)
        'parentId': parent.id,
      if (editing != null && _archived != editing.archived)
        'archived': _archived,
    };
    if (body.isEmpty) return Navigator.pop(context);
    await _run(
      () =>
          ref.read(financeActionsProvider).saveCategory(body, id: editing?.id),
    );
  }

  Future<void> _delete(Category category) async {
    final confirmed = await showNasehConfirm(
      context,
      title: tr('تمسح الفئة؟', 'Delete the category?'),
      message: categoryDeleteMessage(category, widget.all),
      confirmLabel: tr('امسحها', 'Delete'),
      cancelLabel: tr('إلغاء', 'Cancel'),
    );
    if (!confirmed || !mounted) return;
    await _run(
      () => ref.read(financeActionsProvider).deleteCategory(category.id),
    );
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _saving = true;
      _serverError = null;
    });
    final navigator = Navigator.of(context);
    try {
      await action();
      navigator.pop();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _serverError = error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final editing = _editing;
    final palette = NasehPalette.of(context);
    return FormSheet(
      title: widget.parent != null
          ? tr(
              'فئة فرعية في ${widget.parent!.ref.name}',
              'Subcategory of ${widget.parent!.ref.name}',
            )
          : editing == null
          ? widget.kind == CategoryKind.expense
                ? tr('فئة مصروف جديدة', 'New expense category')
                : tr('فئة دخل جديدة', 'New income category')
          : tr('تعديل الفئة', 'Edit category'),
      submitLabel: tr('احفظ', 'Save'),
      saving: _saving,
      error: _serverError,
      onSubmit: _saving ? null : _submit,
      children: [
        LabeledField(
          label: tr('اسم الفئة', 'Category name'),
          controller: _name,
          maxLength: 30,
          error: _error,
        ),
        const SizedBox(height: 16),
        ChoiceRow(
          label: tr('الأيقونة', 'Icon'),
          children: [
            for (final icon in _icons)
              _Choice(
                id: 'icon-$icon',
                label: _iconNames[icon]!,
                selected: _icon == icon,
                color: _icon == icon ? palette.brandSoft : palette.soft,
                onTap: () => setState(() => _icon = icon),
                child: LucideIcon(
                  categoryIcon(icon),
                  size: 20,
                  color: _icon == icon ? palette.brandInk : palette.ink,
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        ChoiceRow(
          label: tr('اللون', 'Colour'),
          children: [
            for (final tone in _tones)
              _Choice(
                id: 'tone-$tone',
                label: _toneNames[tone]!,
                selected: _tone == tone,
                color: context.tone(toneColors(tone).foreground),
                onTap: () => setState(() => _tone = tone),
                child: _tone == tone
                    ? LucideIcon(Lucide.check, size: 20, color: palette.surface)
                    : const SizedBox.shrink(),
              ),
          ],
        ),
        if (editing != null) ...[
          const SizedBox(height: 20),
          if (editing.isProtected)
            Text(
              tr(
                'فئة أساسية: تقدر تعدّلها، بس مش تتمسح.',
                'A basic category: you can change it, not delete it.',
              ),
              style: NasehType.caption.copyWith(color: palette.muted),
            )
          else ...[
            SwitchRow(
              title: tr(
                'مؤرشفة: متظهرش وانت بتسجّل',
                'Archived: hidden while recording',
              ),
              value: _archived,
              onChanged: (value) => setState(() => _archived = value),
            ),
            const SizedBox(height: 12),
            NasehButton(
              label: tr('امسح الفئة', 'Delete category'),
              variant: NasehButtonVariant.danger,
              size: NasehButtonSize.medium,
              onPressed: _saving ? null : () => _delete(editing),
            ),
          ],
        ],
      ],
    );
  }
}

class _Choice extends StatelessWidget {
  const _Choice({
    required this.id,
    required this.label,
    required this.selected,
    required this.color,
    required this.onTap,
    required this.child,
  });

  final String id;
  final String label;
  final bool selected;
  final Color color;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: label,
    child: Material(
      key: ValueKey(id),
      color: color,
      shape: CircleBorder(
        side: selected
            ? BorderSide(color: NasehPalette.of(context).brandInk, width: 2)
            : BorderSide.none,
      ),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox.square(dimension: 48, child: Center(child: child)),
      ),
    ),
  );
}
