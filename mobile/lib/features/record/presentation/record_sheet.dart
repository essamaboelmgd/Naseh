import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../offline/application/transaction_outbox.dart';
import '../../offline/data/transaction_drafts.dart';
import '../../offline/presentation/outbox_text.dart';
import '../../settings/application/balance_visibility.dart';
import '../application/record_form.dart';
import 'account_picker.dart';
import '../../categories/presentation/categories_screen.dart';
import 'record_fields.dart';
import 'record_parts.dart';
import 'transfer_screen.dart';
import '../../../core/format/format.dart';

Map<RecordType, String> get _typeLabels => {
  RecordType.expense: tr('مصروف', 'Expense'),
  RecordType.income: tr('دخل', 'Income'),
  RecordType.transfer: tr('تحويل', 'Transfer'),
};

/// How much of the page stays visible above the sheet.
const _peek = 56.0;

/// Opens the sheet to record a transaction, to edit [editing], or to fix
/// [pending], which the server refused.
Future<void> showRecordSheet(
  BuildContext context, {
  String? accountId,
  Transaction? editing,
  RecordType? type,
  String? toAccountId,
  int? amount,
  DateTime? now,
  TransactionDraft? pending,
}) {
  final isTransfer =
      type == RecordType.transfer || pending?.transaction['type'] == 'TRANSFER';
  if (editing == null && isTransfer) {
    return showTransferScreen(
      context,
      fromId: accountId,
      toId: toAccountId,
      amount: amount,
      now: now,
      pending: pending,
    );
  }
  final media = MediaQueryData.fromView(View.of(context));
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useRootNavigator: true,
    constraints: BoxConstraints(
      maxHeight: media.size.height - media.viewPadding.top - _peek,
    ),
    builder: (_) => RecordSheet(
      accountId: accountId,
      editing: editing,
      type: type,
      toAccountId: toAccountId,
      amount: amount,
      now: now,
      pending: pending,
    ),
  );
}

class RecordSheet extends ConsumerWidget {
  const RecordSheet({
    super.key,
    this.accountId,
    this.editing,
    this.type,
    this.toAccountId,
    this.amount,
    this.now,
    this.pending,
  });

  final String? accountId;
  final Transaction? editing;

  /// Starting values for a new record, such as paying a card from another account.
  final RecordType? type;
  final String? toAccountId;
  final int? amount;

  /// Fixes the date of a new record, so screenshots do not change daily.
  final DateTime? now;

  /// An item still on the phone that this record takes the place of.
  final TransactionDraft? pending;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider);
    final categories = ref.watch(categoriesProvider);
    final loaded = accounts.value;
    final loadedCategories = categories.value;

    final Widget body;
    if (loaded == null || loadedCategories == null) {
      final error = accounts.error ?? categories.error;
      body = error == null
          ? const _RecordSkeleton()
          : AsyncBody(
              error: errorMessage(error),
              onRetry: () {
                ref
                  ..invalidate(accountsProvider)
                  ..invalidate(categoriesProvider);
              },
            );
    } else {
      body = _RecordBody(
        accounts: loaded.accounts,
        categories: loadedCategories,
        accountId: accountId,
        editing: editing,
        type: type,
        toAccountId: toAccountId,
        amount: amount,
        now: now,
        pending: pending,
      );
    }

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(heightFactor: 1, child: body),
    );
  }
}

class _RecordSkeleton extends StatelessWidget {
  const _RecordSkeleton();

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          NasehText('سجّل عملية', style: NasehType.h3),
          const SizedBox(height: 28),
          for (final width in [140.0, 220.0, 280.0, 240.0]) ...[
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Container(
                width: width,
                height: 24,
                decoration: BoxDecoration(
                  color: NasehPalette.of(context).soft,
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
            const SizedBox(height: 28),
          ],
          const Spacer(),
          const LinearProgressIndicator(),
        ],
      ),
    ),
  );
}

class _RecordBody extends ConsumerStatefulWidget {
  const _RecordBody({
    required this.accounts,
    required this.categories,
    required this.accountId,
    required this.editing,
    required this.type,
    required this.toAccountId,
    required this.amount,
    required this.now,
    required this.pending,
  });

  final List<Account> accounts;
  final List<Category> categories;
  final String? accountId;
  final Transaction? editing;
  final RecordType? type;
  final String? toAccountId;
  final int? amount;
  final DateTime? now;
  final TransactionDraft? pending;

  @override
  ConsumerState<_RecordBody> createState() => _RecordBodyState();
}

class _RecordBodyState extends ConsumerState<_RecordBody> {
  late RecordForm _form;
  late final List<AccountChoice> _choices;
  final _amount = TextEditingController();
  final _toAmount = TextEditingController();
  final _fee = TextEditingController();
  final _title = TextEditingController();
  final _note = TextEditingController();

  RecordErrors _errors = const {};
  var _more = false;
  String? _serverError;
  String? _feeHint;
  bool _saving = false;
  bool _loadingFee = false;

  Transaction? get _editing => widget.editing;
  bool get _wordsOnly => _editing != null && isWordsOnly(_editing!);
  bool get _isRefund => _editing != null && isRefund(_editing!);
  bool get _moneyFixed => _editing != null && isMoneyFixed(_editing!);

  @override
  void initState() {
    super.initState();
    _choices = _accountChoices();
    final editing = _editing;
    final pending = widget.pending;
    _form = editing != null
        ? RecordForm.editing(editing)
        : pending != null
        ? RecordForm.pending(pending.transaction)
        : RecordForm(
            type: widget.type ?? RecordType.expense,
            occurredAt: widget.now ?? DateTime.now(),
            accountId: widget.accountId ?? _defaultSourceId(),
            toAccountId: widget.toAccountId ?? '',
            amount: widget.amount == null ? '' : toInputText(widget.amount!),
          );
    _amount.text = _form.amount;
    _toAmount.text = _form.toAmount;
    _fee.text = _form.fee;
    _title.text = _form.title;
    _note.text = _form.note;
  }

  @override
  void dispose() {
    for (final controller in [_amount, _toAmount, _fee, _title, _note]) {
      controller.dispose();
    }
    super.dispose();
  }

  /// The first account that is not the one being paid into.
  String _defaultSourceId() =>
      _choices.where((c) => c.id != widget.toAccountId).firstOrNull?.id ?? '';

  List<AccountChoice> _accountChoices() {
    final choices = [
      for (final account in widget.accounts)
        AccountChoice(
          id: account.id,
          name: account.name,
          currency: account.currency,
          balance: account.balance,
        ),
    ];
    for (final ref in [_editing?.account, _editing?.toAccount]) {
      if (ref != null && choices.every((choice) => choice.id != ref.id)) {
        choices.add(
          AccountChoice(id: ref.id, name: ref.name, currency: ref.currency),
        );
      }
    }
    return choices;
  }

  AccountChoice? _choice(String id) =>
      _choices.where((choice) => choice.id == id).firstOrNull;

  RecordForm _snapshot() => _form.copyWith(
    amount: _amount.text,
    toAmount: _toAmount.text,
    fee: _fee.text,
    title: _title.text,
    note: _note.text,
  );

  bool _needsToAmount(RecordForm form) {
    final from = _choice(form.accountId);
    final to = _choice(form.toAccountId);
    return form.isTransfer &&
        from != null &&
        to != null &&
        from.currency != to.currency;
  }

  List<Category> _categoriesFor(RecordType type) {
    final kind = type == RecordType.income
        ? CategoryKind.income
        : CategoryKind.expense;
    return [
      for (final category in widget.categories)
        if (category.kind == kind &&
            (!category.archived || category.id == _form.categoryId))
          category,
    ];
  }

  void _update(
    RecordForm Function(RecordForm form) change, {
    RecordField? clear,
  }) {
    setState(() {
      _form = change(_snapshot());
      if (clear != null) _errors = {..._errors}..remove(clear);
    });
  }

  /// A new transfer has its own screen, which takes over from the sheet.
  void _selectType(RecordType type) {
    if (type != RecordType.transfer) {
      _update((form) => form.copyWith(type: type, categoryId: ''));
      return;
    }
    final navigator = Navigator.of(context, rootNavigator: true);
    final fromId = _form.accountId;
    final amount = parsePiastres(_amount.text);
    Navigator.pop(context);
    showTransferScreen(
      navigator.context,
      fromId: fromId.isEmpty ? null : fromId,
      amount: amount,
      now: widget.now,
    );
  }

  Future<void> _pickAccount({required bool destination}) async {
    final id = await showAccountPicker(
      context,
      title: destination ? tr('إلى حساب', 'To account') : _accountLabel(),
      choices: _choices,
      selectedId: destination ? _form.toAccountId : _form.accountId,
    );
    if (id == null || !mounted) return;
    _update(
      (form) => destination
          ? form.copyWith(toAccountId: id)
          : form.copyWith(accountId: id),
      clear: destination ? RecordField.toAccount : RecordField.account,
    );
  }

  /// Names the first account row: where the money leaves, lands, or both.
  String _accountLabel() => switch (_form.type) {
    RecordType.income => tr('في أنهي حساب', 'In which account'),
    RecordType.transfer => tr('من', 'From'),
    RecordType.expense => tr('من أنهي حساب', 'From which account'),
  };

  String _accountValue(AccountChoice? choice) {
    if (choice == null) return tr('اختار حساب', 'Choose an account');
    final balance = choice.balance;
    final hidden = ref.watch(balanceVisibilityProvider).value ?? true;
    return balance == null
        ? choice.name
        : joinDetails([choice.name, hidden ? '••••' : formatAmount(balance)]);
  }

  String get _dateValue {
    final date = _form.occurredAt;
    final now = widget.now ?? DateTime.now();
    final time = formatTime(date);
    if (DateUtils.isSameDay(date, now)) {
      return tr('النهارده $time', 'Today $time');
    }
    final yesterday = DateTime(now.year, now.month, now.day - 1);
    if (DateUtils.isSameDay(date, yesterday)) {
      return tr('أمس $time', 'Yesterday $time');
    }
    return formatPattern('EEEE d MMMM', date);
  }

  /// The budget that covers the chosen category, for a new expense.
  Budget? _budget() {
    if (_editing != null || _form.type != RecordType.expense) return null;
    final budgets = ref.watch(budgetsProvider).value?.budgets ?? const [];
    return budgets
        .where(
          (budget) => budget.categories.any((c) => c.id == _form.categoryId),
        )
        .firstOrNull;
  }

  String get _submitLabel {
    if (_editing != null) return tr('احفظ التعديل', 'Save changes');
    final amount = parsePiastres(_amount.text);
    if (amount == null) return nasehTranslate(context, 'سجّل');
    final currency = _choice(_form.accountId)?.currency ?? 'EGP';
    return tr(
      'سجّل ${formatMoney(amount, currency: currency)}',
      'Record ${formatMoney(amount, currency: currency)}',
    );
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.occurredAt,
      firstDate: DateTime(2000),
      lastDate: now,
      locale: Localizations.localeOf(context),
    );
    if (picked == null) return;
    final sameDay = DateUtils.isSameDay(picked, now);
    _update(
      (form) => form.copyWith(
        occurredAt: DateTime(
          picked.year,
          picked.month,
          picked.day,
          sameDay ? now.hour : form.occurredAt.hour,
          sameDay ? now.minute : form.occurredAt.minute,
        ),
      ),
    );
  }

  Future<void> _suggestFee() async {
    final form = _snapshot();
    final amount = parsePiastres(form.amount);
    if (amount == null || form.accountId.isEmpty) {
      setState(() {
        _errors = {
          ..._errors,
          if (amount == null) RecordField.amount: 'اكتب مبلغ أكبر من صفر.',
          if (form.accountId.isEmpty) RecordField.account: 'اختار الحساب.',
        };
      });
      return;
    }
    setState(() => _loadingFee = true);
    try {
      final suggestion = await ref
          .read(financeRepositoryProvider)
          .transferFee(accountId: form.accountId, amount: amount);
      if (!mounted) return;
      _fee.text = suggestion.fee == 0 ? '' : toInputText(suggestion.fee);
      setState(() {
        _loadingFee = false;
        _feeHint = suggestion.isInstapay
            ? tr(
                'إنستاباي بياخد ${formatAmount(suggestion.fee)} ج.م على المبلغ ده.',
                'InstaPay charges ${formatAmount(suggestion.fee)} EGP on this amount.',
              )
            : tr('مفيش رسوم على التحويل ده.', 'This transfer has no fee.');
      });
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _loadingFee = false;
          _serverError = error.message;
        });
      }
    }
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final needsToAmount = _needsToAmount(form);
    final errors = _wordsOnly
        ? (_isRefund ? validateRefund(form) : <RecordField, String>{})
        : validateRecord(
            form,
            needsToAmount: needsToAmount,
            moneyFixed: _moneyFixed,
          );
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
    var notice = nasehTranslate(
      context,
      _editing == null
          ? tr('اتسجّلت العملية.', 'Transaction recorded.')
          : tr('اتحفظ التعديل.', 'Changes saved.'),
    );
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = _editing;
      if (editing == null) {
        final result = await actions.recordTransaction(
          toCreateBody(form, needsToAmount: needsToAmount),
          replaces: widget.pending,
        );
        if (result == RecordResult.queued) notice = queued;
      } else {
        await actions.updateTransaction(
          editing.id,
          toUpdateBody(form, needsToAmount: needsToAmount, editing: editing),
        );
      }
      navigator.pop();
      messenger.showSnackBar(SnackBar(content: Text(notice)));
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
    final from = _choice(_form.accountId);
    final to = _choice(_form.toAccountId);

    return Column(
      children: [
        const SizedBox(height: 10),
        const SheetHandle(),
        const SizedBox(height: 16),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            children: _spaced([
              if (editing) NasehText('تعديل العملية', style: NasehType.h2),
              if (_choices.isEmpty)
                const ErrorText(
                  'ضيف حساب الأول من صفحة الحسابات، وبعدين سجّل عليه.',
                ),
              if (!_wordsOnly) ..._moneyFields(from, to),
              if (_isRefund) _amountField(from),
              _panel(from, to),
              if (_form.isTransfer && !_wordsOnly) ..._transferFields(from, to),
              if (!editing) const CaptureShortcuts(),
              ..._extraFields(),
              if (_serverError != null) ErrorText(_serverError),
            ]),
          ),
        ),
        SafeArea(
          top: false,
          minimum: const EdgeInsets.only(bottom: 30),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: NasehButton(
              label: _submitLabel,
              icon: Lucide.check,
              loading: _saving,
              onPressed: _choices.isEmpty ? null : _submit,
            ),
          ),
        ),
      ],
    );
  }

  static List<Widget> _spaced(List<Widget> children) => [
    for (final (index, child) in children.indexed) ...[
      if (index > 0) const SizedBox(height: 16),
      child,
    ],
  ];

  List<Widget> _moneyFields(AccountChoice? from, AccountChoice? to) {
    final budget = _budget();
    return [
      if (_editing == null)
        NasehSegments<RecordType>(
          options: _typeLabels.map(
            (type, label) => MapEntry(type, nasehTranslate(context, label)),
          ),
          selected: _form.type,
          onSelected: _selectType,
        ),
      if (_moneyFixed)
        NasehText(
          'المبلغ والحساب ثابتين هنا، لأن المصروف ده تبع فاتورة متقسمة.',
          style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
        ),
      if (!_moneyFixed)
        _amountField(
          from,
          hint: budget == null ? null : BudgetHint(budget: budget),
        ),
      if (!_form.isTransfer)
        CategoryPicker(
          categories: _categoriesFor(_form.type),
          selectedId: _form.categoryId,
          error: _errors[RecordField.category],
          onManage: _manageCategories,
          onSelected: (id) => _update(
            (form) => form.copyWith(categoryId: id),
            clear: RecordField.category,
          ),
        ),
    ];
  }

  Widget _amountField(AccountChoice? from, {Widget? hint}) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Column(
      children: [
        HeroAmountField(
          controller: _amount,
          currency: from?.currency ?? 'EGP',
          error: _errors[RecordField.amount],
          onChanged: (_) => setState(() {}),
        ),
        ?hint,
      ],
    ),
  );

  /// Lets the list be changed without losing what is typed here.
  Future<void> _manageCategories() async {
    await openCategories(
      context,
      kind: _form.type == RecordType.income
          ? CategoryKind.income
          : CategoryKind.expense,
    );
    if (!mounted) return;
    try {
      final categories = await ref.read(categoriesProvider.future);
      if (!mounted) return;
      if (!categories.any((category) => category.id == _form.categoryId)) {
        _update((form) => form.copyWith(categoryId: ''));
      }
    } on ApiException {
      return;
    }
  }

  Widget _panel(AccountChoice? from, AccountChoice? to) {
    final errors = [
      _errors[RecordField.account],
      _errors[RecordField.toAccount],
    ].nonNulls;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        NasehCard(
          color: NasehPalette.of(context).soft,
          bordered: false,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
          child: Column(
            children: [
              if (!_wordsOnly && !_moneyFixed)
                DetailRow(
                  icon: Lucide.wallet,
                  label: _accountLabel(),
                  value: _accountValue(from),
                  verticalPadding: 12,
                  onTap: () => _pickAccount(destination: false),
                ),
              if (!_wordsOnly && _form.isTransfer)
                DetailRow(
                  icon: Lucide.wallet,
                  label: 'إلى',
                  value: _accountValue(to),
                  verticalPadding: 12,
                  onTap: () => _pickAccount(destination: true),
                ),
              DetailRow(
                icon: Lucide.calendar,
                label: 'امتى',
                value: _dateValue,
                verticalPadding: 12,
                onTap: _pickDate,
              ),
              NoteRow(controller: _note),
            ],
          ),
        ),
        for (final error in errors) ErrorText(error),
      ],
    );
  }

  List<Widget> _transferFields(AccountChoice? from, AccountChoice? to) => [
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        LabeledField(
          label: 'رسوم التحويل',
          controller: _fee,
          number: true,
          hint: '0',
          helper: _feeHint,
          error: _errors[RecordField.fee],
          suffix: currencyLabel(from?.currency ?? 'EGP'),
        ),
        TextButton(
          onPressed: _loadingFee ? null : _suggestFee,
          child: const NasehText('استخدم رسوم إنستاباي'),
        ),
      ],
    ),
    if (_needsToAmount(_form))
      LabeledField(
        label: 'المبلغ اللي وصل',
        controller: _toAmount,
        number: true,
        error: _errors[RecordField.toAmount],
        suffix: currencyLabel(to?.currency ?? 'EGP'),
      ),
  ];

  /// The name and the statistics switch, which most records never need.
  List<Widget> _extraFields() {
    if (_editing == null && !_more) {
      return [
        TextButton(
          onPressed: () => setState(() => _more = true),
          child: const NasehText('تفاصيل أكتر'),
        ),
      ];
    }
    return [
      LabeledField(
        label: 'الاسم',
        controller: _title,
        maxLength: 60,
        hint: _form.type == RecordType.income
            ? tr('مثلاً: مرتب ديسمبر', 'For example: December salary')
            : tr('مثلاً: طلبات', 'For example: orders'),
      ),
      if (!_wordsOnly)
        SwitchRow(
          title: 'متحسبهاش في إحصائيات الشهر',
          value: _form.excludeFromStats,
          onChanged: (value) =>
              _update((form) => form.copyWith(excludeFromStats: value)),
        ),
    ];
  }
}
