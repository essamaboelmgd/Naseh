import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/finance_models.dart';
import '../../../core/localization/app_language.dart';

enum RecordType {
  expense(TransactionType.expense),
  income(TransactionType.income),
  transfer(TransactionType.transfer);

  const RecordType(this.transaction);

  final TransactionType transaction;
}

enum RecordField { amount, account, toAccount, category, toAmount, fee }

typedef RecordErrors = Map<RecordField, String>;

/// Everything the record sheet collects. Ids are empty strings until chosen.
class RecordForm {
  const RecordForm({
    required this.type,
    required this.occurredAt,
    this.amount = '',
    this.accountId = '',
    this.toAccountId = '',
    this.toAmount = '',
    this.fee = '',
    this.categoryId = '',
    this.title = '',
    this.note = '',
    this.excludeFromStats = false,
  });

  factory RecordForm.editing(Transaction transaction) => RecordForm(
    type: switch (transaction.type) {
      TransactionType.income => RecordType.income,
      TransactionType.transfer => RecordType.transfer,
      _ => RecordType.expense,
    },
    occurredAt: transaction.occurredAt.toLocal(),
    amount: toInputText(transaction.amount),
    accountId: transaction.account.id,
    toAccountId: transaction.toAccount?.id ?? '',
    toAmount: transaction.toAmount == null
        ? ''
        : toInputText(transaction.toAmount!),
    fee: transaction.fee == 0 ? '' : toInputText(transaction.fee),
    categoryId: transaction.category?.id ?? '',
    title: transaction.title ?? '',
    note: transaction.note ?? '',
    excludeFromStats: transaction.excludeFromStats,
  );

  /// From the body [toCreateBody] made, for an item still on the phone.
  factory RecordForm.pending(Json body) {
    String money(String key) {
      final value = body[key];
      return value is int && value != 0 ? toInputText(value) : '';
    }

    return RecordForm(
      type: RecordType.values.firstWhere(
        (type) => type.transaction.api == body['type'],
        orElse: () => RecordType.expense,
      ),
      occurredAt:
          DateTime.tryParse(body['occurredAt'] as String? ?? '')?.toLocal() ??
          DateTime.now(),
      amount: money('amount'),
      accountId: body['accountId'] as String? ?? '',
      toAccountId: body['toAccountId'] as String? ?? '',
      toAmount: money('toAmount'),
      fee: money('fee'),
      categoryId: body['categoryId'] as String? ?? '',
      title: body['title'] as String? ?? '',
      note: body['note'] as String? ?? '',
      excludeFromStats: body['excludeFromStats'] == true,
    );
  }

  final RecordType type;
  final DateTime occurredAt;
  final String amount;
  final String accountId;
  final String toAccountId;
  final String toAmount;
  final String fee;
  final String categoryId;
  final String title;
  final String note;
  final bool excludeFromStats;

  RecordForm copyWith({
    RecordType? type,
    DateTime? occurredAt,
    String? amount,
    String? accountId,
    String? toAccountId,
    String? toAmount,
    String? fee,
    String? categoryId,
    String? title,
    String? note,
    bool? excludeFromStats,
  }) => RecordForm(
    type: type ?? this.type,
    occurredAt: occurredAt ?? this.occurredAt,
    amount: amount ?? this.amount,
    accountId: accountId ?? this.accountId,
    toAccountId: toAccountId ?? this.toAccountId,
    toAmount: toAmount ?? this.toAmount,
    fee: fee ?? this.fee,
    categoryId: categoryId ?? this.categoryId,
    title: title ?? this.title,
    note: note ?? this.note,
    excludeFromStats: excludeFromStats ?? this.excludeFromStats,
  );

  bool get isTransfer => type == RecordType.transfer;

  /// A blank fee means no fee.
  int? get feePiastres => fee.trim().isEmpty ? 0 : parsePiastres(fee);
}

/// The one money field a refund lets the user correct.
RecordErrors validateRefund(RecordForm form) => {
  if (parsePiastres(form.amount) == null) RecordField.amount: _amountError,
};

String get _amountError =>
    tr('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.');

/// Checks what the app can know; the server has the final word on the rest.
/// With [moneyFixed] the amount and account are not the user's to give.
RecordErrors validateRecord(
  RecordForm form, {
  required bool needsToAmount,
  bool moneyFixed = false,
}) {
  final errors = <RecordField, String>{};
  if (!moneyFixed && parsePiastres(form.amount) == null) {
    errors[RecordField.amount] = _amountError;
  }
  if (!moneyFixed && form.accountId.isEmpty) {
    errors[RecordField.account] = tr('اختار الحساب.', 'Select an account.');
  }
  if (form.isTransfer) {
    if (form.toAccountId.isEmpty) {
      errors[RecordField.toAccount] = tr(
        'اختار الحساب اللي هتحوّل له.',
        'Choose the account to transfer to.',
      );
    } else if (form.toAccountId == form.accountId) {
      errors[RecordField.toAccount] = tr(
        'اختار حسابين مختلفين.',
        'Choose two different accounts.',
      );
    }
    if (needsToAmount && parsePiastres(form.toAmount) == null) {
      errors[RecordField.toAmount] = tr(
        'اكتب المبلغ اللي وصل بالعملة التانية.',
        'Enter the amount received in the other currency.',
      );
    }
    if (form.feePiastres == null) {
      errors[RecordField.fee] = tr(
        'الرسوم لازم تكون رقم.',
        'The fee must be a number.',
      );
    }
  } else if (form.categoryId.isEmpty) {
    errors[RecordField.category] = tr('اختار فئة.', 'Choose a category.');
  }
  return errors;
}

String? _text(String value) => value.trim().isEmpty ? null : value.trim();

Json _moneyFields(
  RecordForm form, {
  required bool needsToAmount,
  bool moneyFixed = false,
}) => {
  if (!moneyFixed) ...{
    'accountId': form.accountId,
    'amount': parsePiastres(form.amount)!,
  },
  'excludeFromStats': form.excludeFromStats,
  if (form.isTransfer) ...{
    'toAccountId': form.toAccountId,
    'fee': form.feePiastres ?? 0,
    'toAmount': needsToAmount ? parsePiastres(form.toAmount) : null,
  } else
    'categoryId': form.categoryId,
};

Json _words(RecordForm form) => {
  'title': _text(form.title),
  'note': _text(form.note),
  'occurredAt': form.occurredAt.toUtc().toIso8601String(),
};

Json toCreateBody(RecordForm form, {required bool needsToAmount}) => {
  'type': form.type.transaction.api,
  ..._moneyFields(form, needsToAmount: needsToAmount),
  ..._words(form),
};

/// A refund follows its expense: its amount can be corrected, its account and category cannot.
Json toUpdateBody(
  RecordForm form, {
  required bool needsToAmount,
  required Transaction editing,
}) {
  final wordsOnly = isWordsOnly(editing);
  return {
    if (!wordsOnly)
      ..._moneyFields(
        form,
        needsToAmount: needsToAmount,
        moneyFixed: isMoneyFixed(editing),
      ),
    if (isRefund(editing)) 'amount': parsePiastres(form.amount)!,
    ..._words(form),
  };
}

/// A split bill owns the amount and account of its expense: the server
/// refuses an edit that so much as names them.
bool isMoneyFixed(Transaction transaction) =>
    transaction.managedBy == TransactionManager.split;

bool isRefund(Transaction transaction) =>
    transaction.type == TransactionType.refund;

bool isWordsOnly(Transaction transaction) =>
    isRefund(transaction) || transaction.type == TransactionType.adjustment;
