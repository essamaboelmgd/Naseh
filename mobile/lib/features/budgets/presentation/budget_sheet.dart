import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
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
import '../../../core/localization/app_language.dart';

/// Opens the sheet to add a budget, or to edit [editing]. Completes with true
/// when the budget was deleted.
Future<bool?> showBudgetSheet(BuildContext context, {Budget? editing}) =>
    showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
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

  Future<void> _change(
    Future<void> Function(FinanceActions actions, String id) action, {
    required bool deleted,
  }) async {
    setState(() {
      _saving = true;
      _serverError = null;
    });
    final navigator = Navigator.of(context);
    try {
      await action(ref.read(financeActionsProvider), _editing!.id);
      navigator.pop(deleted);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  Future<void> _archive() => _change(
    (actions, id) =>
        actions.updateBudget(id, {'archived': !_editing!.archived}),
    deleted: false,
  );

  Future<void> _delete() async {
    final confirmed = await showNasehConfirm(
      context,
      title: 'تمسح الميزانية؟',
      message: 'العمليات نفسها مش هتتمسح.',
      confirmLabel: 'امسح الميزانية',
    );
    if (confirmed != true || !mounted) return;
    await _change((actions, id) => actions.deleteBudget(id), deleted: true);
  }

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
        SheetHeader(
          title: editing
              ? tr('تعديل الميزانية', 'Edit budget')
              : tr('ميزانية جديدة', 'New budget'),
          onClose: () => Navigator.pop(context),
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
                suffix: currencyLabel('EGP'),
                error: _errors[BudgetField.amount],
              ),
              const SizedBox(height: 16),
              const LocalizedFieldLabel('كل قد إيه'),
              NasehSegments<BudgetPeriod>(
                options: budgetPeriodLabels,
                selected: _form.period,
                onSelected: (period) =>
                    _update((form) => form.copyWith(period: period)),
              ),
              const SizedBox(height: 16),
              _CategoryPicker(
                categories: _choices,
                selected: _form.categoryIds,
                error: _errors[BudgetField.categories],
                onToggle: (id) => _update((form) => form.toggleCategory(id)),
              ),
              const SizedBox(height: 16),
              LocalizedFieldLabel(
                tr(
                  'نبّهني لما أوصل ${_alertText()}',
                  'Alert me when I reach ${_alertText()}',
                ),
              ),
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
              if (editing) ...[
                const SizedBox(height: 16),
                Row(
                  spacing: 10,
                  children: [
                    Expanded(
                      child: NasehButton(
                        label: _editing!.archived
                            ? tr('رجّعها من الأرشيف', 'Restore from archive')
                            : tr('أرشف الميزانية', 'Archive budget'),
                        variant: NasehButtonVariant.secondary,
                        size: NasehButtonSize.medium,
                        onPressed: _saving ? null : _archive,
                      ),
                    ),
                    Expanded(
                      child: NasehButton(
                        label: 'امسح الميزانية',
                        variant: NasehButtonVariant.danger,
                        size: NasehButtonSize.medium,
                        onPressed: _saving ? null : _delete,
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
          child: SubmitButton(
            label: editing
                ? tr('احفظ', 'Save')
                : tr('ضيف الميزانية', 'Add budget'),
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
        const LocalizedFieldLabel('الفئات اللي تتحسب'),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final category in categories)
              NasehChip(
                icon: categoryIcon(category.ref.icon),
                label: category.ref.name,
                selected: selected.contains(category.id),
                onTap: () => onToggle(category.id),
              ),
          ],
        ),
        FieldError(error),
      ],
    );
  }
}
