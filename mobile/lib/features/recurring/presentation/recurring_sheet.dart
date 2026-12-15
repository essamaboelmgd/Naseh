import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/due_label.dart';
import '../application/recurring_form.dart';
import 'recurring_style.dart';

const _remindChoices = [0, 1, 2, 3, 5, 7, 14];
const _noAccount = AccountChoice(id: '', name: 'مش محدد', currency: '');
const _dateRange = Duration(days: 365 * 10);

/// Opens the sheet to add a payment, to edit [editing], or to start from [prefill].
Future<void> showRecurringSheet(
  BuildContext context, {
  Recurring? editing,
  RecurringForm? prefill,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => RecurringSheet(editing: editing, prefill: prefill),
);

class RecurringSheet extends ConsumerWidget {
  const RecurringSheet({super.key, this.editing, this.prefill});

  final Recurring? editing;
  final RecurringForm? prefill;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider);
    final categories = ref.watch(categoriesProvider);
    final loadedAccounts = accounts.value;
    final loadedCategories = categories.value;

    final Widget body;
    if (loadedAccounts == null || loadedCategories == null) {
      final error = accounts.error ?? categories.error;
      body = AsyncBody(
        error: error == null ? null : errorMessage(error),
        onRetry: () {
          ref
            ..invalidate(accountsProvider)
            ..invalidate(categoriesProvider);
        },
      );
    } else {
      body = _RecurringBody(
        accounts: loadedAccounts.accounts,
        categories: loadedCategories,
        editing: editing,
        prefill: prefill,
      );
    }
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(heightFactor: 1, child: body),
    );
  }
}

class _RecurringBody extends ConsumerStatefulWidget {
  const _RecurringBody({
    required this.accounts,
    required this.categories,
    required this.editing,
    required this.prefill,
  });

  final List<Account> accounts;
  final List<Category> categories;
  final Recurring? editing;
  final RecurringForm? prefill;

  @override
  ConsumerState<_RecurringBody> createState() => _RecurringBodyState();
}

class _RecurringBodyState extends ConsumerState<_RecurringBody> {
  late RecurringForm _form;
  final _name = TextEditingController();
  final _amount = TextEditingController();
  final _total = TextEditingController();

  RecurringErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  Recurring? get _editing => widget.editing;

  @override
  void initState() {
    super.initState();
    final editing = _editing;
    _form = editing != null
        ? RecurringForm.editing(editing)
        : widget.prefill ?? RecurringForm(nextDueDate: _today());
    _name.text = _form.name;
    _amount.text = _form.amount;
    _total.text = _form.totalInstallments;
  }

  @override
  void dispose() {
    for (final controller in [_name, _amount, _total]) {
      controller.dispose();
    }
    super.dispose();
  }

  static DateTime _today() {
    final now = DateTime.now();
    return DateTime(now.year, now.month, now.day);
  }

  RecurringForm _snapshot() => _form.copyWith(
    name: _name.text,
    amount: _amount.text,
    totalInstallments: _total.text,
  );

  void _update(RecurringForm Function(RecurringForm form) change) =>
      setState(() => _form = change(_snapshot()));

  List<AccountChoice> get _accountChoices => [
    _noAccount,
    for (final account in widget.accounts)
      AccountChoice(
        id: account.id,
        name: account.name,
        currency: account.currency,
      ),
    ?_missingAccount(),
  ];

  AccountChoice? _missingAccount() {
    final ref = _editing?.account;
    if (ref == null || widget.accounts.any((a) => a.id == ref.id)) return null;
    return AccountChoice(id: ref.id, name: ref.name, currency: ref.currency);
  }

  List<Category> get _categoryChoices => [
    for (final category in widget.categories)
      if (category.kind == CategoryKind.expense &&
          (!category.archived || category.id == _form.categoryId))
        category,
  ];

  Future<void> _pickDate() async {
    final today = _today();
    final current = _form.nextDueDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: current.isBefore(today) ? current : today,
      lastDate: today.add(_dateRange),
      locale: const Locale('ar', 'EG'),
    );
    if (picked != null) _update((form) => form.copyWith(nextDueDate: picked));
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateRecurring(form);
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
        await actions.createRecurring(toCreateRecurringBody(form));
      } else {
        await actions.updateRecurring(editing.id, toUpdateRecurringBody(form));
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
                  editing ? 'تعديل الدفعة' : 'دفعة جديدة',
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
            children: _fields(editing),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
          child: NasehButton(
            label: editing ? 'احفظ' : 'ضيف الدفعة',
            variant: NasehButtonVariant.brand,
            loading: _saving,
            onPressed: _submit,
          ),
        ),
      ],
    );
  }

  List<Widget> _fields(bool editing) {
    return [
      if (!editing) ...[
        SegmentedButton<RecurringKind>(
          showSelectedIcon: false,
          segments: [
            for (final kind in RecurringKind.values)
              ButtonSegment(
                value: kind,
                label: Text(recurringKindLabels[kind]!),
              ),
          ],
          selected: {_form.kind},
          onSelectionChanged: (selected) =>
              _update((form) => form.copyWith(kind: selected.first)),
        ),
        const SizedBox(height: 20),
      ],
      LabeledField(
        label: 'الاسم',
        controller: _name,
        maxLength: 60,
        hint: 'مثلاً: فاتورة الكهرباء',
        error: _errors[RecurringField.name],
      ),
      const SizedBox(height: 16),
      LabeledField(
        label: _form.isInstallment ? 'قيمة القسط' : 'المبلغ',
        controller: _amount,
        number: true,
        hint: '0',
        suffix: 'ج.م',
        error: _errors[RecurringField.amount],
      ),
      if (_form.isInstallment) ...[
        const SizedBox(height: 16),
        LabeledField(
          label: 'عدد الأقساط',
          controller: _total,
          number: true,
          hint: 'مثلاً: 12',
          error: _errors[RecurringField.totalInstallments],
        ),
      ],
      const SizedBox(height: 16),
      AccountDropdown(
        label: 'بتتدفع من',
        choices: _accountChoices,
        selectedId: _form.accountId,
        hint: 'مش محدد',
        error: null,
        onChanged: (id) => _update((form) => form.copyWith(accountId: id)),
      ),
      const SizedBox(height: 16),
      CategoryChips(
        categories: _categoryChoices,
        selectedId: _form.categoryId,
        error: null,
        onSelected: (id) => _update(
          (form) => form.copyWith(categoryId: id == form.categoryId ? '' : id),
        ),
      ),
      const SizedBox(height: 16),
      const FieldLabel('بتتكرر'),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final frequency in RecurringFrequency.values)
            ChoiceChip(
              label: Text(frequencyLabels[frequency]!),
              selected: _form.frequency == frequency,
              showCheckmark: false,
              onSelected: (_) =>
                  _update((form) => form.copyWith(frequency: frequency)),
              selectedColor: NasehColors.ink900,
              backgroundColor: NasehColors.bgSurface,
              side: BorderSide(
                color: _form.frequency == frequency
                    ? NasehColors.ink900
                    : NasehColors.lineDefault,
              ),
              shape: const StadiumBorder(),
              labelStyle: NasehTextStyles.captionMedium.copyWith(
                color: _form.frequency == frequency
                    ? Colors.white
                    : NasehColors.ink900,
              ),
            ),
        ],
      ),
      const SizedBox(height: 16),
      const FieldLabel('الاستحقاق الجاي'),
      InkWell(
        onTap: _pickDate,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
        child: InputDecorator(
          decoration: const InputDecoration(
            suffixIcon: LucideIcon(Lucide.calendar, size: 20),
          ),
          child: Text(
            DateFormat('EEEE d MMMM y', 'ar_EG').format(_form.nextDueDate),
            style: NasehTextStyles.body,
          ),
        ),
      ),
      const SizedBox(height: 16),
      const FieldLabel('فكّرني'),
      DropdownButtonFormField<int>(
        initialValue: _form.remindDaysBefore,
        isExpanded: true,
        items: [
          for (final days in {..._remindChoices, _form.remindDaysBefore})
            DropdownMenuItem(
              value: days,
              child: Text(
                days == 0 ? 'يوم الاستحقاق' : 'قبلها بـ${dayCount(days)}',
              ),
            ),
        ],
        onChanged: (days) {
          if (days != null) {
            _update((form) => form.copyWith(remindDaysBefore: days));
          }
        },
      ),
      ErrorText(_serverError),
    ];
  }
}
