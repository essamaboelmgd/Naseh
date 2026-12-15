import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/debt_form.dart';

const _noAccount = AccountChoice(id: '', name: 'من غير حساب', currency: '');

/// Opens the sheet that records a payment on [debt]. True once it was saved.
Future<bool?> showDebtPaymentSheet(BuildContext context, Debt debt) =>
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => DebtPaymentSheet(debt: debt),
    );

class DebtPaymentSheet extends ConsumerStatefulWidget {
  const DebtPaymentSheet({super.key, required this.debt});

  final Debt debt;

  @override
  ConsumerState<DebtPaymentSheet> createState() => _DebtPaymentSheetState();
}

class _DebtPaymentSheetState extends ConsumerState<DebtPaymentSheet> {
  final _amount = TextEditingController();
  late PaymentForm _form;
  String? _amountError;
  String? _serverError;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _form = PaymentForm.fullRemaining(widget.debt.remaining);
    _amount.text = _form.amount;
  }

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  PaymentForm _snapshot() => PaymentForm(
    remaining: _form.remaining,
    amount: _amount.text,
    accountId: _form.accountId,
    date: _form.date,
  );

  Future<void> _pickDate() async {
    final today = dateOnly(DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.date,
      firstDate: today.subtract(const Duration(days: 365 * 10)),
      lastDate: today,
      locale: const Locale('ar', 'EG'),
    );
    if (picked != null && mounted) {
      final form = _snapshot();
      setState(
        () => _form = PaymentForm(
          remaining: form.remaining,
          amount: form.amount,
          accountId: form.accountId,
          date: picked,
        ),
      );
    }
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validatePayment(form);
    setState(() {
      _form = form;
      _amountError = errors[PaymentField.amount];
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      await ref
          .read(financeActionsProvider)
          .payDebt(widget.debt.id, toPayDebtBody(form));
      navigator.pop(true);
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
    final accounts = ref.watch(accountsProvider);
    final loaded = accounts.value;
    final debt = widget.debt;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('سجّل سداد', style: NasehTextStyles.h2),
            const SizedBox(height: 4),
            Text(
              'الباقي ${formatMoney(debt.remaining, currency: debt.currency)}',
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 20),
            LabeledField(
              label: 'المبلغ',
              controller: _amount,
              number: true,
              suffix: currencyLabel(debt.currency),
              error: _amountError,
            ),
            const SizedBox(height: 16),
            if (loaded == null)
              AsyncBody(
                error: accounts.hasError ? errorMessage(accounts.error!) : null,
                onRetry: () => ref.invalidate(accountsProvider),
              )
            else
              AccountDropdown(
                label: 'الحساب (اختياري)',
                hint: _noAccount.name,
                selectedId: _form.accountId,
                error: null,
                choices: [
                  _noAccount,
                  for (final account in loaded.accounts)
                    AccountChoice(
                      id: account.id,
                      name: account.name,
                      currency: account.currency,
                    ),
                ],
                onChanged: (id) {
                  final form = _snapshot();
                  setState(
                    () => _form = PaymentForm(
                      remaining: form.remaining,
                      amount: form.amount,
                      accountId: id,
                      date: form.date,
                    ),
                  );
                },
              ),
            const SizedBox(height: 16),
            const FieldLabel('التاريخ'),
            InkWell(
              onTap: _pickDate,
              borderRadius: BorderRadius.circular(NasehRadius.sm),
              child: InputDecorator(
                decoration: const InputDecoration(
                  suffixIcon: LucideIcon(Lucide.calendar, size: 20),
                ),
                child: Text(
                  DateFormat('EEEE d MMMM y', 'ar_EG').format(_form.date),
                  style: NasehTextStyles.body,
                ),
              ),
            ),
            ErrorText(_serverError),
            const SizedBox(height: 20),
            NasehButton(
              label: 'سجّل',
              variant: NasehButtonVariant.brand,
              loading: _saving,
              onPressed: _submit,
            ),
          ],
        ),
      ),
    );
  }
}
