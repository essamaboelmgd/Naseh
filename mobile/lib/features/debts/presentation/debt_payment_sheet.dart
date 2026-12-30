import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/debt_form.dart';
import '../../../core/localization/app_language.dart';

const _noAccount = AccountChoice(id: '', name: 'من غير حساب', currency: '');

/// Opens the sheet that records a payment on [debt], or corrects [editing].
/// True once it was saved.
Future<bool?> showDebtPaymentSheet(
  BuildContext context,
  Debt debt, {
  DateTime Function() clock = DateTime.now,
  DebtPayment? editing,
}) => showModalBottomSheet<bool>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => DebtPaymentSheet(debt: debt, clock: clock, editing: editing),
);

class DebtPaymentSheet extends ConsumerStatefulWidget {
  const DebtPaymentSheet({
    super.key,
    required this.debt,
    this.clock = DateTime.now,
    this.editing,
  });

  /// The recorded payment being corrected; null when adding one.
  final DebtPayment? editing;

  final Debt debt;
  final DateTime Function() clock;

  @override
  ConsumerState<DebtPaymentSheet> createState() => _DebtPaymentSheetState();
}

class _DebtPaymentSheetState extends ConsumerState<DebtPaymentSheet> {
  final _amount = TextEditingController();
  final _note = TextEditingController();
  late PaymentForm _form;
  String? _amountError;
  String? _serverError;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    _form = editing == null
        ? PaymentForm.fullRemaining(widget.debt.remaining, now: widget.clock())
        : PaymentForm(
            remaining: widget.debt.remaining,
            amount: toInputText(editing.amount),
            accountId: editing.account?.id ?? '',
            date: editing.occurredAt.toLocal(),
          );
    _note.text = editing?.note ?? '';
    _amount.text = _form.amount;
  }

  @override
  void dispose() {
    _amount.dispose();
    _note.dispose();
    super.dispose();
  }

  PaymentForm _snapshot() => PaymentForm(
    remaining: _form.remaining,
    amount: _amount.text,
    accountId: _form.accountId,
    date: _form.date,
  );

  Future<void> _pickDate() async {
    final today = dateOnly(widget.clock());
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.date,
      firstDate: DateTime(today.year - 20),
      lastDate: today,
    );
    if (picked != null && mounted) {
      final form = _snapshot();
      setState(
        () => _form = PaymentForm(
          remaining: form.remaining,
          amount: form.amount,
          accountId: form.accountId,
          date: switch (widget.editing) {
            final payment? => movedDate(
              payment.occurredAt.toLocal(),
              picked,
              widget.clock(),
            ),
            null => picked,
          },
        ),
      );
    }
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final editing = widget.editing;
    // What an edited payment may reach depends on the others: the server says.
    final errors = editing == null || parsePiastres(form.amount) == null
        ? validatePayment(form)
        : const <PaymentField, String>{};
    setState(() {
      _form = form;
      _amountError = errors[PaymentField.amount];
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      final actions = ref.read(financeActionsProvider);
      if (editing == null) {
        await actions.payDebt(widget.debt.id, toPayDebtBody(form));
      } else {
        final changes = paymentChanges(
          editing,
          amount: form.amount,
          accountId: form.accountId,
          note: _note.text,
          date: form.date,
        );
        if (changes.isNotEmpty) {
          await actions.updateDebtPayment(widget.debt.id, editing.id, changes);
        }
      }
      navigator.pop(true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = correctionMessage(error);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider);
    final loaded = accounts.value;
    final debt = widget.debt;
    final editing = widget.editing;
    final original = editing?.account;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SheetHeader(
              title: editing == null
                  ? tr('سجّل سداد', 'Record payment')
                  : tr('تعديل السداد', 'Edit payment'),
              subtitle: tr(
                'الباقي ${formatMoney(debt.remaining, currency: debt.currency)}',
                'Remaining ${formatMoney(debt.remaining, currency: debt.currency)}',
              ),
              padding: const EdgeInsets.only(bottom: 16),
              onClose: () => Navigator.pop(context),
            ),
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
                hint: storedName(_noAccount.name),
                selectedId: _form.accountId,
                error: null,
                choices: [
                  _noAccount,
                  if (original != null &&
                      loaded.accounts.every((a) => a.id != original.id))
                    AccountChoice(
                      id: original.id,
                      name: original.name,
                      currency: original.currency,
                    ),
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
            const LocalizedFieldLabel('التاريخ'),
            InkWell(
              onTap: _pickDate,
              borderRadius: BorderRadius.circular(NasehRadius.sm),
              child: InputDecorator(
                decoration: const InputDecoration(
                  suffixIcon: FieldIcon(Lucide.calendar),
                ),
                child: Text(
                  formatPattern('EEEE d MMMM y', _form.date),
                  style: NasehTextStyles.body,
                ),
              ),
            ),
            if (editing != null) ...[
              const SizedBox(height: 16),
              LabeledField(
                label: 'ملاحظة (اختياري)',
                controller: _note,
                maxLength: 280,
              ),
              const OfflineEditNote(),
            ],
            ErrorText(_serverError),
            const SizedBox(height: 20),
            SubmitButton(
              label: editing == null
                  ? tr('سجّل', 'Record')
                  : tr('احفظ التعديل', 'Save changes'),
              loading: _saving,
              onPressed: _submit,
            ),
          ],
        ),
      ),
    );
  }
}
