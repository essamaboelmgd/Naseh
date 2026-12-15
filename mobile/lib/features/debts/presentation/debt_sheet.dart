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
import '../../finance/data/debt_models.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/debt_form.dart';
import 'person_picker.dart';

const _noAccount = AccountChoice(id: '', name: 'مش محدد', currency: '');
const _dateRange = Duration(days: 365 * 10);
const _maxGroupChips = 8;

/// Opens the sheet to add a debt, optionally for [person], or to edit [editing].
Future<void> showDebtSheet(
  BuildContext context, {
  Debt? editing,
  PersonRef? person,
  DebtDirection? direction,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) =>
      DebtSheet(editing: editing, person: person, direction: direction),
);

class DebtSheet extends ConsumerStatefulWidget {
  const DebtSheet({super.key, this.editing, this.person, this.direction});

  final Debt? editing;
  final PersonRef? person;
  final DebtDirection? direction;

  @override
  ConsumerState<DebtSheet> createState() => _DebtSheetState();
}

class _DebtSheetState extends ConsumerState<DebtSheet> {
  late DebtForm _form;
  final _amount = TextEditingController();
  final _title = TextEditingController();
  final _group = TextEditingController();

  DebtErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  Debt? get _editing => widget.editing;

  @override
  void initState() {
    super.initState();
    final editing = _editing;
    _form = editing != null
        ? DebtForm.editing(editing)
        : DebtForm(
            personId: widget.person?.id ?? '',
            personName: widget.person?.name ?? '',
            direction: widget.direction ?? DebtDirection.lent,
          );
    _amount.text = _form.amount;
    _title.text = _form.title;
    _group.text = _form.groupName;
  }

  @override
  void dispose() {
    for (final controller in [_amount, _title, _group]) {
      controller.dispose();
    }
    super.dispose();
  }

  DebtForm _snapshot() => _form.copyWith(
    amount: _amount.text,
    title: _title.text,
    groupName: _group.text,
  );

  void _update(DebtForm Function(DebtForm form) change) =>
      setState(() => _form = change(_snapshot()));

  static DateTime _today() => dateOnly(DateTime.now());

  Future<void> _pickPerson() async {
    final choice = await showPersonPicker(context);
    if (choice == null || !mounted) return;
    if (choice.personId != null) {
      _update(
        (form) =>
            form.copyWith(personId: choice.personId, personName: choice.name),
      );
      return;
    }
    await _createPerson(choice.name);
  }

  Future<void> _createPerson(String name) async {
    try {
      final person = await ref.read(financeActionsProvider).createPerson({
        'name': name,
      });
      if (mounted) {
        _update(
          (form) => form.copyWith(personId: person.id, personName: person.name),
        );
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _serverError = error.message);
    }
  }

  Future<void> _pickDate() async {
    final today = _today();
    final current = _form.dueDate ?? today;
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: current.isBefore(today) ? current : today,
      lastDate: today.add(_dateRange),
      locale: const Locale('ar', 'EG'),
    );
    if (picked != null) _update((form) => form.copyWith(dueDate: picked));
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateDebt(form);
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
        await actions.createDebt(toCreateDebtBody(form));
      } else {
        await actions.updateDebt(editing.id, toUpdateDebtBody(form));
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
    final accounts = ref.watch(accountsProvider);
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(
        heightFactor: 1,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      editing ? 'تعديل الدين' : 'دين جديد',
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
                children: _fields(editing, accounts.value?.accounts),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: NasehButton(
                label: editing ? 'احفظ' : 'ضيف الدين',
                variant: NasehButtonVariant.brand,
                loading: _saving,
                onPressed: _submit,
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _fields(bool editing, List<Account>? accounts) {
    return [
      const FieldLabel('الشخص'),
      InkWell(
        onTap: editing ? null : _pickPerson,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
        child: InputDecorator(
          decoration: InputDecoration(
            errorText: _errors[DebtField.person],
            suffixIcon: editing
                ? null
                : const LucideIcon(Lucide.search, size: 20),
          ),
          child: Text(
            _form.personName.isEmpty ? 'اختار أو ضيف شخص' : _form.personName,
            style: NasehTextStyles.body.copyWith(
              color: _form.personName.isEmpty ? NasehColors.ink400 : null,
            ),
          ),
        ),
      ),
      const SizedBox(height: 16),
      SegmentedButton<DebtDirection>(
        showSelectedIcon: false,
        segments: [
          for (final direction in DebtDirection.values)
            ButtonSegment(
              value: direction,
              enabled: !editing,
              label: Text(debtDirectionLabels[direction]!),
            ),
        ],
        selected: {_form.direction},
        onSelectionChanged: (selected) =>
            _update((form) => form.copyWith(direction: selected.first)),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Text(
          _form.direction == DebtDirection.lent
              ? 'سلّفت فلوس لحد، وهترجعلك.'
              : 'استلفت فلوس من حد، وهترجعله.',
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
      ),
      const SizedBox(height: 16),
      LabeledField(
        label: 'المبلغ',
        controller: _amount,
        number: true,
        hint: '0',
        suffix: 'ج.م',
        error: _errors[DebtField.amount],
      ),
      const SizedBox(height: 16),
      LabeledField(
        label: 'الدين ده على إيه',
        controller: _title,
        maxLength: 60,
        hint: 'مثلاً: سلفة الإيجار',
        error: _errors[DebtField.title],
      ),
      if (!editing) ...[
        const SizedBox(height: 16),
        AccountDropdown(
          label: 'الحساب (اختياري)',
          choices: [
            _noAccount,
            for (final account in accounts ?? const <Account>[])
              AccountChoice(
                id: account.id,
                name: account.name,
                currency: account.currency,
              ),
          ],
          selectedId: _form.accountId,
          hint: 'مش محدد',
          error: null,
          onChanged: (id) => _update((form) => form.copyWith(accountId: id)),
        ),
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Text(
            'لو اخترت حساب، رصيده هيتعدّل.',
            style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
          ),
        ),
      ],
      const SizedBox(height: 16),
      _DueDateField(
        date: _form.dueDate,
        onPick: _pickDate,
        onClear: () => _update((form) => form.copyWith(clearDueDate: true)),
      ),
      const SizedBox(height: 16),
      LabeledField(
        label: 'المجموعة (اختياري)',
        controller: _group,
        maxLength: 40,
        hint: 'مثلاً: الشغل',
      ),
      _GroupChips(
        onPick: (name) {
          _group.text = name;
          _update((form) => form.copyWith(groupName: name));
        },
      ),
      const SizedBox(height: 8),
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('احسبه في صافي ثروتي'),
        value: _form.includeInNetWorth,
        onChanged: (value) =>
            _update((form) => form.copyWith(includeInNetWorth: value)),
      ),
      ErrorText(_serverError),
    ];
  }
}

class _DueDateField extends StatelessWidget {
  const _DueDateField({
    required this.date,
    required this.onPick,
    required this.onClear,
  });

  final DateTime? date;
  final VoidCallback onPick;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final picked = date;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const FieldLabel('ميعاد السداد (اختياري)'),
        InkWell(
          onTap: onPick,
          borderRadius: BorderRadius.circular(NasehRadius.sm),
          child: InputDecorator(
            decoration: InputDecoration(
              suffixIcon: picked == null
                  ? const LucideIcon(Lucide.calendar, size: 20)
                  : IconButton(
                      tooltip: 'شيل الميعاد',
                      onPressed: onClear,
                      icon: const LucideIcon(Lucide.close, size: 20),
                    ),
            ),
            child: Text(
              picked == null
                  ? 'من غير ميعاد'
                  : DateFormat('EEEE d MMMM y', 'ar_EG').format(picked),
              style: NasehTextStyles.body.copyWith(
                color: picked == null ? NasehColors.ink400 : null,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _GroupChips extends ConsumerWidget {
  const _GroupChips({required this.onPick});

  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final groups = ref.watch(debtGroupsProvider).value;
    if (groups == null || groups.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final group in groups.take(_maxGroupChips))
            ActionChip(
              label: Text(group.name),
              onPressed: () => onPick(group.name),
              backgroundColor: NasehColors.bgSoft,
              side: BorderSide.none,
              shape: const StadiumBorder(),
              labelStyle: NasehTextStyles.captionMedium,
            ),
        ],
      ),
    );
  }
}
