import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/budget_form.dart';
import 'budget_style.dart';

/// Opens the sheet to add a budget, or to edit [editing].
Future<void> showBudgetSheet(BuildContext context, {Budget? editing}) =>
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => BudgetSheet(editing: editing),
    );

class BudgetSheet extends ConsumerWidget {
  const BudgetSheet({super.key, this.editing});

  final Budget? editing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(categoriesProvider);
    final loaded = categories.value;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(
        heightFactor: 1,
        child: loaded == null
            ? AsyncBody(
                error: categories.hasError
                    ? errorMessage(categories.error!)
                    : null,
                onRetry: () => ref.invalidate(categoriesProvider),
              )
            : _BudgetBody(categories: loaded, editing: editing),
      ),
    );
  }
}

class _BudgetBody extends ConsumerStatefulWidget {
  const _BudgetBody({required this.categories, required this.editing});

  final List<Category> categories;
  final Budget? editing;

  @override
  ConsumerState<_BudgetBody> createState() => _BudgetBodyState();
}

class _BudgetBodyState extends ConsumerState<_BudgetBody> {
  late BudgetForm _form;
  final _name = TextEditingController();
  final _amount = TextEditingController();

  BudgetErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  Budget? get _editing => widget.editing;

  @override
  void initState() {
    super.initState();
    final editing = _editing;
    _form = editing == null ? const BudgetForm() : BudgetForm.editing(editing);
    _name.text = _form.name;
    _amount.text = _form.amount;
  }

  @override
  void dispose() {
    _name.dispose();
    _amount.dispose();
    super.dispose();
  }

  BudgetForm _snapshot() =>
      _form.copyWith(name: _name.text, amount: _amount.text);

  void _update(BudgetForm Function(BudgetForm form) change) =>
      setState(() => _form = change(_snapshot()));

  List<Category> get _choices => [
    for (final category in widget.categories)
      if (category.kind == CategoryKind.expense &&
          (!category.archived || _form.categoryIds.contains(category.id)))
        category,
  ];

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateBudget(form);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = _editing;
      if (editing == null) {
        await actions.createBudget(toBudgetBody(form));
      } else {
        await actions.updateBudget(editing.id, toBudgetBody(form));
      }
      navigator.pop();
    } on ApiException catch (error) {
      if (error.isPlanLimit) {
        navigator.pop();
        showErrorSnack(messenger, router, error);
      } else if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final editing = _editing != null;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  editing ? 'تعديل الميزانية' : 'ميزانية جديدة',
                  style: NasehTextStyles.h2,
                ),
              ),
              IconButton(
                tooltip: 'اقفل',
                onPressed: () => Navigator.pop(context),
                icon: const LucideIcon(Lucide.close),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            children: [
              LabeledField(
                label: 'اسم الميزانية',
                controller: _name,
                hint: 'مثلاً: أكل وخروجات',
                maxLength: 40,
                error: _errors[BudgetField.name],
              ),
              const SizedBox(height: 16),
              LabeledField(
                label: 'الحد',
                controller: _amount,
                number: true,
                hint: '0',
                suffix: 'ج.م',
                error: _errors[BudgetField.amount],
              ),
              const SizedBox(height: 16),
              const FieldLabel('كل قد إيه'),
              SegmentedButton<BudgetPeriod>(
                showSelectedIcon: false,
                segments: [
                  for (final period in BudgetPeriod.values)
                    ButtonSegment(
                      value: period,
                      label: Text(budgetPeriodLabels[period]!),
                    ),
                ],
                selected: {_form.period},
                onSelectionChanged: (selected) =>
                    _update((form) => form.copyWith(period: selected.first)),
              ),
              const SizedBox(height: 16),
              _CategoryPicker(
                categories: _choices,
                selected: _form.categoryIds,
                error: _errors[BudgetField.categories],
                onToggle: (id) => _update((form) => form.toggleCategory(id)),
              ),
              const SizedBox(height: 16),
              FieldLabel('نبّهني لما أوصل ${_alertText()}'),
              Slider(
                value: _form.alertPercent.toDouble(),
                min: minAlertPercent.toDouble(),
                max: maxAlertPercent.toDouble(),
                divisions: (maxAlertPercent - minAlertPercent) ~/ 5,
                label: _alertText(),
                onChanged: (value) => _update(
                  (form) => form.copyWith(alertPercent: value.round()),
                ),
              ),
              ErrorText(_serverError),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
          child: NasehButton(
            label: editing ? 'احفظ' : 'ضيف الميزانية',
            variant: NasehButtonVariant.brand,
            loading: _saving,
            onPressed: _submit,
          ),
        ),
      ],
    );
  }

  String _alertText() => formatPercent(_form.alertPercent);
}

class _CategoryPicker extends StatelessWidget {
  const _CategoryPicker({
    required this.categories,
    required this.selected,
    required this.onToggle,
    required this.error,
  });

  final List<Category> categories;
  final Set<String> selected;
  final ValueChanged<String> onToggle;
  final String? error;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const FieldLabel('الفئات اللي تتحسب'),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final category in categories)
              FilterChip(
                avatar: LucideIcon(
                  categoryIcon(category.ref.icon),
                  size: 18,
                  color: selected.contains(category.id)
                      ? Colors.white
                      : toneColors(category.ref.tone).foreground,
                ),
                label: Text(category.ref.name),
                selected: selected.contains(category.id),
                showCheckmark: false,
                onSelected: (_) => onToggle(category.id),
                selectedColor: NasehColors.ink900,
                backgroundColor: toneColors(category.ref.tone).background,
                side: BorderSide.none,
                shape: const StadiumBorder(),
                labelStyle: NasehTextStyles.captionMedium.copyWith(
                  color: selected.contains(category.id)
                      ? Colors.white
                      : NasehColors.ink900,
                ),
              ),
          ],
        ),
        FieldError(error),
      ],
    );
  }
}
