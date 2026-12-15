import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/record_form.dart';
import 'record_fields.dart';

const _typeLabels = {
  RecordType.expense: 'مصروف',
  RecordType.income: 'دخل',
  RecordType.transfer: 'تحويل',
};

/// Opens the full-height sheet to record a transaction, or to edit [editing].
Future<void> showRecordSheet(
  BuildContext context, {
  String? accountId,
  Transaction? editing,
  RecordType? type,
  String? toAccountId,
  int? amount,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => RecordSheet(
    accountId: accountId,
    editing: editing,
    type: type,
    toAccountId: toAccountId,
    amount: amount,
  ),
);

class RecordSheet extends ConsumerWidget {
  const RecordSheet({
    super.key,
    this.accountId,
    this.editing,
    this.type,
    this.toAccountId,
    this.amount,
    this.now,
  });

  final String? accountId;
  final Transaction? editing;

  /// Starting values for a new record, such as paying a card from another account.
  final RecordType? type;
  final String? toAccountId;
  final int? amount;

  /// Fixes the date of a new record, so screenshots do not change daily.
  final DateTime? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider);
    final categories = ref.watch(categoriesProvider);
    final loaded = accounts.value;
    final loadedCategories = categories.value;

    final Widget body;
    if (loaded == null || loadedCategories == null) {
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
      body = _RecordBody(
        accounts: loaded.accounts,
        categories: loadedCategories,
        accountId: accountId,
        editing: editing,
        type: type,
        toAccountId: toAccountId,
        amount: amount,
        now: now,
      );
    }

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(heightFactor: 1, child: body),
    );
  }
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
  });

  final List<Account> accounts;
  final List<Category> categories;
  final String? accountId;
  final Transaction? editing;
  final RecordType? type;
  final String? toAccountId;
  final int? amount;
  final DateTime? now;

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
  String? _serverError;
  String? _feeHint;
  bool _saving = false;
  bool _loadingFee = false;

  Transaction? get _editing => widget.editing;
  bool get _wordsOnly => _editing != null && isWordsOnly(_editing!);

  @override
  void initState() {
    super.initState();
    _choices = _accountChoices();
    final editing = _editing;
    _form = editing != null
        ? RecordForm.editing(editing)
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

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.occurredAt,
      firstDate: DateTime(2000),
      lastDate: now,
      locale: const Locale('ar', 'EG'),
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
            ? 'إنستاباي بياخد ${formatAmount(suggestion.fee)} ج.م على المبلغ ده.'
            : 'مفيش رسوم على التحويل ده.';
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
        ? <RecordField, String>{}
        : validateRecord(form, needsToAmount: needsToAmount);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = _editing;
      if (editing == null) {
        await actions.createTransaction(
          toCreateBody(form, needsToAmount: needsToAmount),
        );
      } else {
        await actions.updateTransaction(
          editing.id,
          toUpdateBody(form, needsToAmount: needsToAmount, editing: editing),
        );
      }
      navigator.pop();
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            editing == null ? 'اتسجّلت العملية.' : 'اتحفظ التعديل.',
          ),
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

  @override
  Widget build(BuildContext context) {
    final editing = _editing != null;
    final from = _choice(_form.accountId);
    final to = _choice(_form.toAccountId);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  editing ? 'تعديل العملية' : 'سجّل عملية',
                  style: NasehTextStyles.h2,
                ),
              ),
              IconButton(
                tooltip: 'اقفل',
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            children: [
              if (_choices.isEmpty)
                const ErrorText(
                  'ضيف حساب الأول من صفحة الحسابات، وبعدين سجّل عليه.',
                ),
              if (!_wordsOnly) ..._moneyFields(from, to),
              const SizedBox(height: 16),
              LabeledField(
                label: 'الاسم',
                controller: _title,
                maxLength: 60,
                hint: _form.type == RecordType.income
                    ? 'مثلاً: مرتب ديسمبر'
                    : 'مثلاً: طلبات',
              ),
              const SizedBox(height: 16),
              _DateRow(date: _form.occurredAt, onTap: _pickDate),
              const SizedBox(height: 16),
              LabeledField(
                label: 'ملاحظة',
                controller: _note,
                maxLength: 280,
                hint: 'اختياري',
                lines: 2,
              ),
              if (!_wordsOnly)
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('متحسبهاش في إحصائيات الشهر'),
                  value: _form.excludeFromStats,
                  onChanged: (value) =>
                      _update((form) => form.copyWith(excludeFromStats: value)),
                ),
              ErrorText(_serverError),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
          child: NasehButton(
            label: editing ? 'احفظ التعديل' : 'سجّل',
            variant: NasehButtonVariant.brand,
            loading: _saving,
            onPressed: _choices.isEmpty ? null : _submit,
          ),
        ),
      ],
    );
  }

  List<Widget> _moneyFields(AccountChoice? from, AccountChoice? to) {
    final editing = _editing != null;
    final needsToAmount = _needsToAmount(_form);
    return [
      if (!editing)
        SegmentedButton<RecordType>(
          showSelectedIcon: false,
          segments: [
            for (final type in RecordType.values)
              ButtonSegment(value: type, label: Text(_typeLabels[type]!)),
          ],
          selected: {_form.type},
          onSelectionChanged: (selected) => _update(
            (form) => form.copyWith(type: selected.first, categoryId: ''),
          ),
        ),
      const SizedBox(height: 20),
      AmountField(
        controller: _amount,
        currency: from?.currency ?? 'EGP',
        error: _errors[RecordField.amount],
      ),
      const SizedBox(height: 20),
      if (!_form.isTransfer)
        CategoryChips(
          categories: _categoriesFor(_form.type),
          selectedId: _form.categoryId,
          error: _errors[RecordField.category],
          onSelected: (id) => _update(
            (form) => form.copyWith(categoryId: id),
            clear: RecordField.category,
          ),
        ),
      if (!_form.isTransfer) const SizedBox(height: 16),
      AccountDropdown(
        label: _form.isTransfer ? 'من حساب' : 'الحساب',
        choices: _choices,
        selectedId: _form.accountId,
        error: _errors[RecordField.account],
        onChanged: (id) => _update(
          (form) => form.copyWith(accountId: id),
          clear: RecordField.account,
        ),
      ),
      if (_form.isTransfer) ...[
        const SizedBox(height: 16),
        AccountDropdown(
          label: 'إلى حساب',
          choices: _choices,
          selectedId: _form.toAccountId,
          error: _errors[RecordField.toAccount],
          onChanged: (id) => _update(
            (form) => form.copyWith(toAccountId: id),
            clear: RecordField.toAccount,
          ),
        ),
        const SizedBox(height: 16),
        LabeledField(
          label: 'رسوم التحويل',
          controller: _fee,
          number: true,
          hint: '٠',
          helper: _feeHint,
          error: _errors[RecordField.fee],
          suffix: currencyLabel(from?.currency ?? 'EGP'),
        ),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton(
            onPressed: _loadingFee ? null : _suggestFee,
            child: const Text('استخدم رسوم إنستاباي'),
          ),
        ),
        if (needsToAmount) ...[
          const SizedBox(height: 8),
          LabeledField(
            label: 'المبلغ اللي وصل',
            controller: _toAmount,
            number: true,
            error: _errors[RecordField.toAmount],
            suffix: currencyLabel(to?.currency ?? 'EGP'),
          ),
        ],
      ],
    ];
  }
}

class _DateRow extends StatelessWidget {
  const _DateRow({required this.date, required this.onTap});

  final DateTime date;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const FieldLabel('التاريخ'),
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(NasehRadius.sm),
          child: InputDecorator(
            decoration: const InputDecoration(
              suffixIcon: Icon(Icons.calendar_today_outlined, size: 20),
            ),
            child: Text(
              DateFormat('EEEE d MMMM y', 'ar_EG').format(date),
              style: NasehTextStyles.body,
            ),
          ),
        ),
      ],
    );
  }
}
