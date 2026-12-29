import '../../finance/presentation/localized_field_label.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/debt_form.dart';
import 'person_picker.dart';
import '../../../core/localization/app_language.dart';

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
  useRootNavigator: true,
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
            SheetHeader(
              title: editing
                  ? tr('تعديل الدين', 'Edit debt')
                  : tr('دين جديد', 'New debt'),
              onClose: () => Navigator.pop(context),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                children: _fields(editing, accounts.value?.accounts),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: SubmitButton(
                label: editing
                    ? tr('احفظ', 'Save')
                    : tr('ضيف الدين', 'Add debt'),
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
      const LocalizedFieldLabel('الشخص'),
      InkWell(
        onTap: editing ? null : _pickPerson,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
        child: InputDecorator(
          decoration: InputDecoration(
            errorText: _errors[DebtField.person],
            suffixIcon: editing ? null : const FieldIcon(Lucide.search),
          ),
          child: Text(
            _form.personName.isEmpty
                ? tr('اختار أو ضيف شخص', 'Choose or add a person')
                : _form.personName,
            style: NasehTextStyles.body.copyWith(
              color: _form.personName.isEmpty
                  ? NasehPalette.of(context).subtle
                  : null,
            ),
          ),
        ),
      ),
      const SizedBox(height: 16),
      NasehSegments<DebtDirection>(
        options: debtDirectionLabels,
        selected: _form.direction,
        enabled: !editing,
        onSelected: (direction) =>
            _update((form) => form.copyWith(direction: direction)),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Text(
          _form.direction == DebtDirection.lent
              ? tr(
                  'سلّفت فلوس لحد، وهترجعلك.',
                  'I lent someone money, and they’ll pay me back.',
                )
              : tr(
                  'استلفت فلوس من حد، وهترجعله.',
                  'I borrowed money from someone, and I’ll pay them back.',
                ),
          style: NasehTextStyles.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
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
          child: NasehText(
            'لو اخترت حساب، رصيده هيتعدّل.',
            style: NasehTextStyles.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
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
      SwitchRow(
        title: 'احسبه في صافي ثروتي',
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
        const LocalizedFieldLabel('ميعاد السداد (اختياري)'),
        InkWell(
          onTap: onPick,
          borderRadius: BorderRadius.circular(NasehRadius.sm),
          child: InputDecorator(
            decoration: InputDecoration(
              suffixIcon: picked == null
                  ? const FieldIcon(Lucide.calendar)
                  : IconButton(
                      tooltip: 'شيل الميعاد',
                      onPressed: onClear,
                      icon: const LucideIcon(Lucide.close, size: 20),
                    ),
            ),
            child: Text(
              picked == null
                  ? tr('من غير ميعاد', 'No due date')
                  : DateFormat('EEEE d MMMM y', 'ar_EG').format(picked),
              style: NasehTextStyles.body.copyWith(
                color: picked == null ? NasehPalette.of(context).subtle : null,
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
              backgroundColor: NasehPalette.of(context).soft,
              side: BorderSide.none,
              shape: const StadiumBorder(),
              labelStyle: NasehTextStyles.captionMedium,
            ),
        ],
      ),
    );
  }
}
