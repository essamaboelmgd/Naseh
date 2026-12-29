import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/finance_models.dart';

const accountCurrencies = ['EGP', 'USD', 'EUR', 'SAR'];

const maxCardDay = 28;
const defaultMinPaymentPercent = 5;

enum AccountField {
  name,
  last4,
  openingBalance,
  creditLimit,
  statementDay,
  dueDay,
  minPaymentPercent,
}

typedef AccountErrors = Map<AccountField, String>;

/// Everything the add/edit account sheet collects.
class AccountForm {
  const AccountForm({
    this.kind = AccountKind.bank,
    this.institution = '',
    this.name = '',
    this.last4 = '',
    this.currency = 'EGP',
    this.openingBalance = '',
    this.creditLimit = '',
    this.statementDay = '',
    this.dueDay = '',
    this.minPaymentPercent = '',
    this.excludeFromTotal = false,
    this.linkedAccountId,
  });

  factory AccountForm.editing(Account account) => AccountForm(
    kind: account.kind,
    institution: account.institution ?? '',
    name: account.name,
    last4: account.last4 ?? '',
    currency: account.currency,
    openingBalance: account.openingBalance == 0
        ? ''
        : toInputText(account.openingBalance),
    creditLimit: account.creditLimit == null
        ? ''
        : toInputText(account.creditLimit!),
    statementDay: account.statementDay?.toString() ?? '',
    dueDay: account.dueDay?.toString() ?? '',
    minPaymentPercent: account.minPaymentPercent?.toString() ?? '',
    excludeFromTotal: account.excludeFromTotal,
    linkedAccountId: account.linkedAccountId,
  );

  final AccountKind kind;
  final String institution;
  final String name;
  final String last4;
  final String currency;
  final String openingBalance;
  final String creditLimit;
  final String statementDay;
  final String dueDay;
  final String minPaymentPercent;
  final bool excludeFromTotal;
  final String? linkedAccountId;

  bool get isCard => kind == AccountKind.creditCard;

  /// Wallets and payment methods can sit inside another account.
  bool get canLink => kind == AccountKind.wallet;

  /// True when anything beyond type, name and balance has been filled in.
  bool get hasDetails =>
      institution.isNotEmpty ||
      last4.isNotEmpty ||
      currency != 'EGP' ||
      creditLimit.isNotEmpty ||
      statementDay.isNotEmpty ||
      dueDay.isNotEmpty ||
      minPaymentPercent.isNotEmpty ||
      excludeFromTotal ||
      linkedAccountId != null;

  /// An empty balance means zero.
  int? get openingPiastres =>
      openingBalance.trim().isEmpty ? 0 : parseSignedPiastres(openingBalance);

  AccountForm copyWith({
    AccountKind? kind,
    String? institution,
    String? name,
    String? last4,
    String? currency,
    String? openingBalance,
    String? creditLimit,
    String? statementDay,
    String? dueDay,
    String? minPaymentPercent,
    bool? excludeFromTotal,
    String? linkedAccountId,
    bool clearLink = false,
  }) => AccountForm(
    kind: kind ?? this.kind,
    institution: institution ?? this.institution,
    name: name ?? this.name,
    last4: last4 ?? this.last4,
    currency: currency ?? this.currency,
    openingBalance: openingBalance ?? this.openingBalance,
    creditLimit: creditLimit ?? this.creditLimit,
    statementDay: statementDay ?? this.statementDay,
    dueDay: dueDay ?? this.dueDay,
    minPaymentPercent: minPaymentPercent ?? this.minPaymentPercent,
    excludeFromTotal: excludeFromTotal ?? this.excludeFromTotal,
    linkedAccountId: clearLink ? null : linkedAccountId ?? this.linkedAccountId,
  );
}

final _last4 = RegExp(r'^\d{4}$');

AccountErrors validateAccount(AccountForm form) {
  final errors = <AccountField, String>{};
  if (form.name.trim().length < 2) {
    errors[AccountField.name] = tr(
      'اكتب اسم للحساب.',
      'Enter an account name.',
    );
  }
  if (form.last4.isNotEmpty && !_last4.hasMatch(form.last4)) {
    errors[AccountField.last4] = tr(
      'آخر 4 أرقام بس.',
      'Enter the last 4 digits only.',
    );
  }
  if (form.openingPiastres == null) {
    errors[AccountField.openingBalance] = tr(
      'اكتب رقم صحيح.',
      'Enter a valid number.',
    );
  }
  if (form.isCard &&
      form.creditLimit.trim().isNotEmpty &&
      parsePiastres(form.creditLimit) == null) {
    errors[AccountField.creditLimit] = tr(
      'اكتب الحد الائتماني رقم.',
      'Enter the credit limit as a number.',
    );
  }
  if (form.isCard) {
    if (!_validOptional(form.statementDay, maxCardDay)) {
      errors[AccountField.statementDay] = tr(
        'يوم من 1 لـ $maxCardDay.',
        'Enter a day from 1 to $maxCardDay.',
      );
    }
    if (!_validOptional(form.dueDay, maxCardDay)) {
      errors[AccountField.dueDay] = tr(
        'يوم من 1 لـ $maxCardDay.',
        'Enter a day from 1 to $maxCardDay.',
      );
    }
    if (!_validOptional(form.minPaymentPercent, 100)) {
      errors[AccountField.minPaymentPercent] = tr(
        'نسبة من 1 لـ 100.',
        'Enter a percentage from 1 to 100.',
      );
    }
  }
  return errors;
}

/// Blank is fine; otherwise a whole number from 1 to [max].
bool _validOptional(String text, int max) {
  if (text.trim().isEmpty) return true;
  final value = parseWholeNumber(text);
  return value != null && value >= 1 && value <= max;
}

int? _optionalNumber(String text) =>
    text.trim().isEmpty ? null : parseWholeNumber(text);

Json _fields(AccountForm form) => {
  'name': form.name.trim(),
  'kind': form.kind.api,
  'institution': form.institution.isEmpty ? null : form.institution,
  'last4': form.last4.isEmpty ? null : form.last4,
  'openingBalance': form.openingPiastres ?? 0,
  'creditLimit': form.isCard ? parsePiastres(form.creditLimit) : null,
  'excludeFromTotal': form.excludeFromTotal,
  if (form.isCard) ...{
    'statementDay': _optionalNumber(form.statementDay),
    'dueDay': _optionalNumber(form.dueDay),
    'minPaymentPercent': _optionalNumber(form.minPaymentPercent),
  },
};

Json toCreateAccountBody(AccountForm form) => {
  ..._fields(form),
  if (form.canLink && form.linkedAccountId != null)
    'linkedAccountId': form.linkedAccountId,
  'currency': form.currency,
};

/// The currency of an existing account cannot change.
Json toUpdateAccountBody(AccountForm form) => {
  ..._fields(form),
  if (form.canLink) 'linkedAccountId': form.linkedAccountId,
};

/// Banks, cards and savings list banks, wallets list wallets, cash lists none.
List<Institution> institutionsFor(AccountKind kind, List<Institution> all) =>
    switch (kind) {
      AccountKind.bank || AccountKind.creditCard || AccountKind.savings => [
        for (final i in all)
          if (i.kind == AccountKind.bank) i,
      ],
      AccountKind.wallet => [
        for (final i in all)
          if (i.kind == AccountKind.wallet) i,
      ],
      AccountKind.cash => const [],
    };
