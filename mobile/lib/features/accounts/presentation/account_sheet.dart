import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/account_form.dart';

/// Opens the sheet to add an account, or to edit [editing].
Future<void> showAccountSheet(BuildContext context, {Account? editing}) =>
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => AccountSheet(editing: editing),
    );

class AccountSheet extends ConsumerStatefulWidget {
  const AccountSheet({super.key, this.editing});

  final Account? editing;

  @override
  ConsumerState<AccountSheet> createState() => _AccountSheetState();
}

class _AccountSheetState extends ConsumerState<AccountSheet> {
  late AccountForm _form;
  final _name = TextEditingController();
  final _balance = TextEditingController();
  final _last4 = TextEditingController();
  final _limit = TextEditingController();
  final _statementDay = TextEditingController();
  final _dueDay = TextEditingController();
  final _minPayment = TextEditingController();

  AccountErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  Account? get _editing => widget.editing;

  @override
  void initState() {
    super.initState();
    final editing = _editing;
    _form = editing == null
        ? const AccountForm()
        : AccountForm.editing(editing);
    _name.text = _form.name;
    _balance.text = _form.openingBalance;
    _last4.text = _form.last4;
    _limit.text = _form.creditLimit;
    _statementDay.text = _form.statementDay;
    _dueDay.text = _form.dueDay;
    _minPayment.text = _form.minPaymentPercent;
  }

  @override
  void dispose() {
    for (final controller in [
      _name,
      _balance,
      _last4,
      _limit,
      _statementDay,
      _dueDay,
      _minPayment,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  AccountForm _snapshot() => _form.copyWith(
    name: _name.text,
    openingBalance: _balance.text,
    last4: _last4.text,
    creditLimit: _limit.text,
    statementDay: _statementDay.text,
    dueDay: _dueDay.text,
    minPaymentPercent: _minPayment.text,
  );

  void _pickKind(AccountKind kind) {
    setState(() => _form = _snapshot().copyWith(kind: kind, institution: ''));
  }

  void _pickInstitution(String code, List<Institution> choices) {
    final found = choices.where((i) => i.code == code).firstOrNull;
    final current = _snapshot();
    if (current.name.trim().isEmpty && found != null) _name.text = found.name;
    setState(() {
      _form = current.copyWith(
        institution: code,
        name: _name.text,
        currency: found?.currency ?? current.currency,
      );
    });
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateAccount(form);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = _editing;
      if (editing == null) {
        await actions.createAccount(toCreateAccountBody(form));
      } else {
        await actions.updateAccount(editing.id, toUpdateAccountBody(form));
      }
      navigator.pop();
    } on ApiException catch (error) {
      if (mounted) {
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
    final institutions = ref.watch(institutionsProvider).value ?? const [];
    final choices = institutionsFor(_form.kind, institutions);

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
                      editing ? 'تعديل الحساب' : 'حساب جديد',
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
                  const FieldLabel('نوع الحساب'),
                  _KindChips(selected: _form.kind, onSelected: _pickKind),
                  if (choices.isNotEmpty) ...[
                    const SizedBox(height: 16),
                    _InstitutionDropdown(
                      label: _form.kind == AccountKind.wallet
                          ? 'المحفظة'
                          : 'البنك',
                      choices: choices,
                      selected: _form.institution,
                      onChanged: (code) => _pickInstitution(code, choices),
                    ),
                  ],
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'اسم الحساب',
                    controller: _name,
                    hint: 'مثلاً: حساب المرتب',
                    maxLength: 40,
                    error: _errors[AccountField.name],
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: editing ? 'الرصيد الافتتاحي' : 'الرصيد دلوقتي',
                    controller: _balance,
                    number: true,
                    hint: '0',
                    helper: _form.isCard
                        ? 'لو عليك فلوس اكتبها بالسالب.'
                        : null,
                    error: _errors[AccountField.openingBalance],
                  ),
                  const SizedBox(height: 16),
                  _CurrencyPicker(
                    selected: _form.currency,
                    enabled: !editing,
                    onSelected: (code) => setState(
                      () => _form = _snapshot().copyWith(currency: code),
                    ),
                  ),
                  if (_form.kind != AccountKind.cash) ...[
                    const SizedBox(height: 16),
                    LabeledField(
                      label: 'آخر 4 أرقام',
                      controller: _last4,
                      hint: 'اختياري',
                      maxLength: 4,
                      error: _errors[AccountField.last4],
                    ),
                  ],
                  if (_form.isCard) ...[
                    const SizedBox(height: 16),
                    LabeledField(
                      label: 'الحد الائتماني',
                      controller: _limit,
                      number: true,
                      error: _errors[AccountField.creditLimit],
                    ),
                    const SizedBox(height: 16),
                    LabeledField(
                      label: 'يوم كشف الحساب',
                      controller: _statementDay,
                      number: true,
                      hint: 'اختياري، من 1 لـ 28',
                      error: _errors[AccountField.statementDay],
                    ),
                    const SizedBox(height: 16),
                    LabeledField(
                      label: 'يوم السداد',
                      controller: _dueDay,
                      number: true,
                      hint: 'اختياري، من 1 لـ 28',
                      error: _errors[AccountField.dueDay],
                    ),
                    const SizedBox(height: 16),
                    LabeledField(
                      label: 'الحد الأدنى للسداد',
                      controller: _minPayment,
                      number: true,
                      hint: 'الافتراضي 5',
                      suffix: '%',
                      error: _errors[AccountField.minPaymentPercent],
                    ),
                  ],
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('متحسبوش في إجمالي فلوسي'),
                    value: _form.excludeFromTotal,
                    onChanged: (value) => setState(
                      () =>
                          _form = _snapshot().copyWith(excludeFromTotal: value),
                    ),
                  ),
                  ErrorText(_serverError),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: NasehButton(
                label: editing ? 'احفظ' : 'ضيف الحساب',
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
}

class _KindChips extends StatelessWidget {
  const _KindChips({required this.selected, required this.onSelected});

  final AccountKind selected;
  final ValueChanged<AccountKind> onSelected;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final kind in accountGroupOrder)
          ChoiceChip(
            avatar: LucideIcon(
              accountKindIcon(kind),
              size: 18,
              color: kind == selected ? Colors.white : NasehColors.ink600,
            ),
            label: Text(accountKindLabels[kind]!),
            selected: kind == selected,
            showCheckmark: false,
            onSelected: (_) => onSelected(kind),
            selectedColor: NasehColors.ink900,
            backgroundColor: NasehColors.bgSurface,
            side: BorderSide(
              color: kind == selected
                  ? NasehColors.ink900
                  : NasehColors.lineDefault,
            ),
            shape: const StadiumBorder(),
            labelStyle: NasehTextStyles.captionMedium.copyWith(
              color: kind == selected ? Colors.white : NasehColors.ink900,
            ),
          ),
      ],
    );
  }
}

class _InstitutionDropdown extends StatelessWidget {
  const _InstitutionDropdown({
    required this.label,
    required this.choices,
    required this.selected,
    required this.onChanged,
  });

  final String label;
  final List<Institution> choices;
  final String selected;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FieldLabel(label),
        DropdownButtonFormField<String>(
          key: ValueKey(selected),
          initialValue: choices.any((i) => i.code == selected)
              ? selected
              : null,
          isExpanded: true,
          hint: const Text('اختار (اختياري)'),
          items: [
            for (final institution in choices)
              DropdownMenuItem(
                value: institution.code,
                child: Text(institution.name),
              ),
          ],
          onChanged: (code) {
            if (code != null) onChanged(code);
          },
        ),
      ],
    );
  }
}

class _CurrencyPicker extends StatelessWidget {
  const _CurrencyPicker({
    required this.selected,
    required this.enabled,
    required this.onSelected,
  });

  final String selected;
  final bool enabled;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const FieldLabel('العملة'),
        SegmentedButton<String>(
          showSelectedIcon: false,
          segments: [
            for (final code in accountCurrencies)
              ButtonSegment(value: code, label: Text(code), enabled: enabled),
          ],
          selected: {selected},
          onSelectionChanged: (value) => onSelected(value.first),
        ),
      ],
    );
  }
}
