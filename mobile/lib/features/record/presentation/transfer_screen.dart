import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../offline/application/transaction_outbox.dart';
import '../../offline/data/transaction_drafts.dart';
import '../../offline/presentation/outbox_text.dart';
import '../../settings/application/balance_visibility.dart';
import '../application/record_form.dart';
import 'account_picker.dart';
import 'record_fields.dart';
import 'record_parts.dart';
import 'transfer_parts.dart';

const _feeDelay = Duration(milliseconds: 500);

/// Opens the screen that moves money between two of the user's accounts.
Future<void> showTransferScreen(
  BuildContext context, {
  String? fromId,
  String? toId,
  int? amount,
  DateTime? now,
  TransactionDraft? pending,
}) => Navigator.of(context, rootNavigator: true).push(
  MaterialPageRoute<void>(
    builder: (_) => TransferScreen(
      fromId: fromId,
      toId: toId,
      amount: amount,
      now: now,
      pending: pending,
    ),
  ),
);

class TransferScreen extends ConsumerWidget {
  const TransferScreen({
    super.key,
    this.fromId,
    this.toId,
    this.amount,
    this.now,
    this.pending,
  });

  final String? fromId;
  final String? toId;
  final int? amount;

  /// Fixes the date, so screenshots do not change daily.
  final DateTime? now;

  /// An item still on the phone that this transfer takes the place of.
  final TransactionDraft? pending;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(accountsProvider);
    final accounts = async.value?.accounts;
    if (accounts == null) {
      return Scaffold(
        appBar: const NasehAppBar(title: 'تحويل'),
        body: AsyncBody(
          error: async.hasError ? errorMessage(async.error!) : null,
          onRetry: () => ref.invalidate(accountsProvider),
        ),
      );
    }
    return _TransferForm(
      accounts: accounts,
      fromId: fromId,
      toId: toId,
      amount: amount,
      now: now,
      pending: pending,
    );
  }
}

class _TransferForm extends ConsumerStatefulWidget {
  const _TransferForm({
    required this.accounts,
    required this.fromId,
    required this.toId,
    required this.amount,
    required this.now,
    required this.pending,
  });

  final List<Account> accounts;
  final String? fromId;
  final String? toId;
  final int? amount;
  final DateTime? now;
  final TransactionDraft? pending;

  @override
  ConsumerState<_TransferForm> createState() => _TransferFormState();
}

class _TransferFormState extends ConsumerState<_TransferForm> {
  final _amount = TextEditingController();
  final _toAmount = TextEditingController();
  final _fee = TextEditingController();
  final _title = TextEditingController();
  final _note = TextEditingController();

  late RecordForm _form;
  RecordErrors _errors = const {};
  String? _serverError;
  String? _feeHint;
  TransferFee? _quote;
  Timer? _feeTimer;

  /// Once the user writes a fee, suggestions stop replacing it.
  var _feeTyped = false;
  var _saving = false;
  var _more = false;

  @override
  void initState() {
    super.initState();
    final pending = widget.pending;
    if (pending != null) {
      _form = RecordForm.pending(pending.transaction);
      _amount.text = _form.amount;
      _toAmount.text = _form.toAmount;
      _fee.text = _form.fee;
      _title.text = _form.title;
      _note.text = _form.note;
      _feeTyped = _form.fee.isNotEmpty;
      _scheduleFee();
      return;
    }
    final from =
        widget.fromId ??
        widget.accounts.where((a) => a.id != widget.toId).firstOrNull?.id ??
        '';
    final to =
        widget.toId ??
        widget.accounts.where((a) => a.id != from).firstOrNull?.id ??
        '';
    _form = RecordForm(
      type: RecordType.transfer,
      occurredAt: widget.now ?? DateTime.now(),
      accountId: from,
      toAccountId: to,
    );
    if (widget.amount != null) {
      _amount.text = formatAmount(widget.amount!);
      _scheduleFee();
    }
  }

  @override
  void dispose() {
    _feeTimer?.cancel();
    for (final controller in [_amount, _toAmount, _fee, _title, _note]) {
      controller.dispose();
    }
    super.dispose();
  }

  Account? _account(String id) =>
      widget.accounts.where((account) => account.id == id).firstOrNull;

  RecordForm _snapshot() => _form.copyWith(
    amount: _amount.text,
    toAmount: _toAmount.text,
    fee: _fee.text,
    title: _title.text,
    note: _note.text,
  );

  bool get _needsToAmount {
    final from = _account(_form.accountId);
    final to = _account(_form.toAccountId);
    return from != null && to != null && from.currency != to.currency;
  }

  void _change(RecordForm form) {
    setState(() {
      _form = form;
      _errors = const {};
    });
    _scheduleFee();
  }

  void _scheduleFee() {
    _feeTimer?.cancel();
    _feeTimer = Timer(_feeDelay, _suggestFee);
  }

  /// The server works out the fee and the balance left; a failure just leaves
  /// the fee field to the user.
  Future<void> _suggestFee() async {
    final amount = parsePiastres(_amount.text);
    final accountId = _form.accountId;
    if (amount == null || accountId.isEmpty) {
      setState(() => _quote = null);
      return;
    }
    try {
      final quote = await ref
          .read(financeRepositoryProvider)
          .transferFee(accountId: accountId, amount: amount);
      if (!mounted) return;
      setState(() {
        _quote = quote;
        if (_feeTyped) return;
        _fee.text = quote.fee == 0 ? '' : toInputText(quote.fee);
        _feeHint = transferFeeNote(quote);
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(
        () => _feeHint = error.isTemporary
            ? tr(
                'مش هنقدر نحسب الرسوم من غير نت. لو فيه رسوم اكتبها.',
                'Fees cannot be worked out without a connection. Type them if there are any.',
              )
            : error.message,
      );
    }
  }

  /// What is left in the source account, as the server worked it out with
  /// its own fee; a fee the user typed makes that figure wrong, so it hides.
  String? _balanceNote(Account? from) {
    final quote = _quote;
    if (quote == null ||
        from == null ||
        _feeTyped ||
        (ref.watch(balanceVisibilityProvider).value ?? true)) {
      return null;
    }
    final left = formatMoney(quote.balanceAfter, currency: from.currency);
    return tr(
      'فاضل في ${from.name} بعد التحويل $left',
      'Left in ${from.name} after the transfer: $left',
    );
  }

  Future<void> _pickAccount({required bool destination}) async {
    final id = await showAccountPicker(
      context,
      title: destination
          ? tr('إلى حساب', 'To account')
          : tr('من حساب', 'From account'),
      choices: [
        for (final account in widget.accounts)
          AccountChoice(
            id: account.id,
            name: account.name,
            currency: account.currency,
            balance: account.balance,
          ),
      ],
      selectedId: destination ? _form.toAccountId : _form.accountId,
    );
    if (id == null || !mounted) return;
    _change(
      destination
          ? _form.copyWith(toAccountId: id)
          : _form.copyWith(accountId: id),
    );
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.occurredAt,
      firstDate: DateTime(2000),
      lastDate: DateTime.now(),
    );
    if (picked == null || !mounted) return;
    final time = _form.occurredAt;
    _change(
      _form.copyWith(
        occurredAt: DateTime(
          picked.year,
          picked.month,
          picked.day,
          time.hour,
          time.minute,
        ),
      ),
    );
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateRecord(form, needsToAmount: _needsToAmount);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    final queued = nasehTranslate(context, savedOfflineNotice);
    final recorded = nasehTranslate(context, 'اتسجّلت العملية.');
    try {
      final result = await ref
          .read(financeActionsProvider)
          .recordTransaction(
            toCreateBody(form, needsToAmount: _needsToAmount),
            replaces: widget.pending,
          );
      navigator.pop();
      messenger.showSnackBar(
        SnackBar(
          content: Text(result == RecordResult.queued ? queued : recorded),
        ),
      );
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  String get _submitLabel {
    final amount = parsePiastres(_amount.text);
    if (amount == null) return tr('حوّل', 'Transfer');
    final currency = _account(_form.accountId)?.currency ?? 'EGP';
    return tr(
      'حوّل ${formatMoney(amount, currency: currency)}',
      'Transfer ${formatMoney(amount, currency: currency)}',
    );
  }

  @override
  Widget build(BuildContext context) {
    final from = _account(_form.accountId);
    final to = _account(_form.toAccountId);

    return Scaffold(
      appBar: const NasehAppBar(title: 'تحويل'),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
              children: [
                TransferAccountCard(
                  label: tr('من', 'From'),
                  account: from,
                  onTap: () => _pickAccount(destination: false),
                ),
                ErrorText(_errors[RecordField.account]),
                const SizedBox(height: 14),
                Center(
                  child: NasehIconButton(
                    icon: Lucide.swap,
                    tooltip: 'بدّل الحسابين',
                    style: NasehIconStyle.ink,
                    onPressed: () => _change(
                      _form.copyWith(
                        accountId: _form.toAccountId,
                        toAccountId: _form.accountId,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                TransferAccountCard(
                  label: 'إلى',
                  account: to,
                  onTap: () => _pickAccount(destination: true),
                ),
                ErrorText(_errors[RecordField.toAccount]),
                const SizedBox(height: 14),
                TransferField(
                  label: 'المبلغ',
                  controller: _amount,
                  currency: from?.currency ?? 'EGP',
                  error: _errors[RecordField.amount],
                  helper: _balanceNote(from),
                  autofocus: widget.amount == null,
                  onChanged: (_) {
                    setState(() {});
                    _scheduleFee();
                  },
                ),
                const SizedBox(height: 14),
                TransferField(
                  label: 'رسوم التحويل',
                  controller: _fee,
                  currency: from?.currency ?? 'EGP',
                  error: _errors[RecordField.fee],
                  helper: _feeHint,
                  muted: !_feeTyped,
                  onChanged: (_) => setState(() => _feeTyped = true),
                ),
                if (_needsToAmount) ...[
                  const SizedBox(height: 14),
                  TransferField(
                    label: 'المبلغ اللي وصل',
                    controller: _toAmount,
                    currency: to?.currency ?? 'EGP',
                    error: _errors[RecordField.toAmount],
                  ),
                ],
                const SizedBox(height: 8),
                ..._details(),
                ErrorText(_serverError),
              ],
            ),
          ),
          SafeArea(
            top: false,
            minimum: const EdgeInsets.only(bottom: 34),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: NasehButton(
                label: _submitLabel,
                icon: Lucide.swap,
                loading: _saving,
                onPressed: _submit,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Date, note, name and the statistics switch, which most transfers skip.
  List<Widget> _details() {
    if (!_more) {
      return [
        TextButton(
          onPressed: () => setState(() => _more = true),
          child: const NasehText('تفاصيل أكتر'),
        ),
      ];
    }
    return [
      NasehCard(
        color: context.tone(NasehColors.bgSoft),
        bordered: false,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
        child: Column(
          children: [
            DetailRow(
              icon: Lucide.calendar,
              label: 'امتى',
              value: formatPattern('EEEE d MMMM', _form.occurredAt),
              verticalPadding: 12,
              onTap: _pickDate,
            ),
            NoteRow(controller: _note),
          ],
        ),
      ),
      const SizedBox(height: 14),
      LabeledField(label: 'الاسم', controller: _title, maxLength: 60),
      SwitchRow(
        title: 'متحسبهاش في إحصائيات الشهر',
        value: _form.excludeFromStats,
        onChanged: (value) =>
            _change(_snapshot().copyWith(excludeFromStats: value)),
      ),
    ];
  }
}
