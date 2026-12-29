import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/account_form.dart';
import '../../../core/localization/app_language.dart';

/// Opens the sheet to add an account, or to edit [editing].
Future<void> showAccountSheet(BuildContext context, {Account? editing}) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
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
  late bool _detailsOpen;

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
    _detailsOpen = editing != null && _form.hasDetails;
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
    if (errors.isNotEmpty) {
      if (errors.keys.any(
        (field) =>
            field != AccountField.name && field != AccountField.openingBalance,
      )) {
        setState(() => _detailsOpen = true);
      }
      return;
    }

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
    final accounts = ref.watch(accountsProvider).value?.accounts ?? const [];
    final linkable = [
      for (final account in accounts)
        if (account.id != _editing?.id && account.kind != AccountKind.wallet)
          account,
    ];

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(
        heightFactor: 1,
        child: Column(
          children: [
            SheetHeader(
              title: editing
                  ? tr('تعديل الحساب', 'Edit account')
                  : tr('حساب جديد', 'New account'),
              onClose: () => Navigator.pop(context),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                children: [
                  const LocalizedFieldLabel('نوع الحساب'),
                  _KindChips(selected: _form.kind, onSelected: _pickKind),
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
                    label: editing
                        ? tr('الرصيد الافتتاحي', 'Opening balance')
                        : tr('الرصيد دلوقتي', 'Current balance'),
                    controller: _balance,
                    number: true,
                    hint: '0',
                    helper: _form.isCard
                        ? tr(
                            'لو عليك فلوس اكتبها بالسالب.',
                            'Enter a negative amount if you owe money.',
                          )
                        : null,
                    error: _errors[AccountField.openingBalance],
                  ),
                  const SizedBox(height: 8),
                  _DetailsToggle(
                    open: _detailsOpen,
                    onTap: () => setState(() => _detailsOpen = !_detailsOpen),
                  ),
                  if (_detailsOpen) _details(editing, choices, linkable),
                  ErrorText(_serverError),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: SubmitButton(
                label: editing
                    ? tr('احفظ', 'Save')
                    : tr('ضيف الحساب', 'Add account'),
                loading: _saving,
                onPressed: _submit,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _details(
    bool editing,
    List<Institution> choices,
    List<Account> linkable,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (choices.isNotEmpty) ...[
          const SizedBox(height: 8),
          _InstitutionDropdown(
            label: _form.kind == AccountKind.wallet
                ? tr('المحفظة', 'Wallet')
                : tr('البنك', 'Bank'),
            choices: choices,
            selected: _form.institution,
            onChanged: (code) => _pickInstitution(code, choices),
          ),
        ],
        const SizedBox(height: 16),
        _CurrencyPicker(
          selected: _form.currency,
          enabled: !editing,
          onSelected: (code) =>
              setState(() => _form = _snapshot().copyWith(currency: code)),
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
        if (_form.canLink && linkable.isNotEmpty) ...[
          const SizedBox(height: 16),
          _LinkedAccountPicker(
            accounts: linkable,
            selected: _form.linkedAccountId,
            onChanged: (id) => setState(() {
              _form = id == null
                  ? _snapshot().copyWith(clearLink: true)
                  : _snapshot().copyWith(linkedAccountId: id);
            }),
          ),
        ],
        if (_form.isCard) ..._cardFields(),
        SwitchRow(
          title: 'متحسبوش في إجمالي فلوسي',
          value: _form.excludeFromTotal,
          onChanged: (value) => setState(
            () => _form = _snapshot().copyWith(excludeFromTotal: value),
          ),
        ),
      ],
    );
  }

  List<Widget> _cardFields() => [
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
  ];
}

/// The row that shows or hides the optional fields.
class _DetailsToggle extends StatelessWidget {
  const _DetailsToggle({required this.open, required this.onTap});

  final bool open;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(NasehShape.field),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          children: [
            Expanded(
              child: NasehText(
                'تفاصيل أكتر',
                style: NasehType.bodyStrong.copyWith(color: palette.brandInk),
              ),
            ),
            AnimatedRotation(
              turns: open ? 0.5 : 0,
              duration: const Duration(milliseconds: 150),
              child: LucideIcon(
                Lucide.chevronDown,
                size: 20,
                color: palette.brandInk,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LinkedAccountPicker extends StatelessWidget {
  const _LinkedAccountPicker({
    required this.accounts,
    required this.selected,
    required this.onChanged,
  });

  final List<Account> accounts;
  final String? selected;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const LocalizedFieldLabel('مربوط بحساب'),
        NasehDropdown<String?>(
          value: accounts.any((a) => a.id == selected) ? selected : null,
          hint: 'مش مربوط (اختياري)',
          items: [
            const DropdownMenuItem<String?>(
              value: null,
              child: NasehText('مش مربوط'),
            ),
            for (final account in accounts)
              DropdownMenuItem<String?>(
                value: account.id,
                child: Text(account.name),
              ),
          ],
          onChanged: onChanged,
        ),
      ],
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
          NasehChip(
            icon: accountKindIcon(kind),
            label: accountKindLabels[kind]!,
            selected: kind == selected,
            onTap: () => onSelected(kind),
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
        LocalizedFieldLabel(label),
        NasehDropdown<String>(
          value: choices.any((i) => i.code == selected) ? selected : null,
          hint: 'اختار (اختياري)',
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
        const LocalizedFieldLabel('العملة'),
        NasehSegments<String>(
          options: {for (final code in accountCurrencies) code: code},
          selected: selected,
          enabled: enabled,
          onSelected: onSelected,
        ),
      ],
    );
  }
}
