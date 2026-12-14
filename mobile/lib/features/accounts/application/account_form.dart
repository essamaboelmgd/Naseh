import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/finance_models.dart';

const accountCurrencies = ['EGP', 'USD', 'EUR', 'SAR'];

enum AccountField { name, last4, openingBalance, creditLimit }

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
    this.excludeFromTotal = false,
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
    excludeFromTotal: account.excludeFromTotal,
  );

  final AccountKind kind;
  final String institution;
  final String name;
  final String last4;
  final String currency;
  final String openingBalance;
  final String creditLimit;
  final bool excludeFromTotal;

  bool get isCard => kind == AccountKind.creditCard;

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
    bool? excludeFromTotal,
  }) => AccountForm(
    kind: kind ?? this.kind,
    institution: institution ?? this.institution,
    name: name ?? this.name,
    last4: last4 ?? this.last4,
    currency: currency ?? this.currency,
    openingBalance: openingBalance ?? this.openingBalance,
    creditLimit: creditLimit ?? this.creditLimit,
    excludeFromTotal: excludeFromTotal ?? this.excludeFromTotal,
  );
}

final _last4 = RegExp(r'^\d{4}$');

AccountErrors validateAccount(AccountForm form) {
  final errors = <AccountField, String>{};
  if (form.name.trim().length < 2) {
    errors[AccountField.name] = 'اكتب اسم للحساب.';
  }
  if (form.last4.isNotEmpty && !_last4.hasMatch(form.last4)) {
    errors[AccountField.last4] = 'آخر ٤ أرقام بس.';
  }
  if (form.openingPiastres == null) {
    errors[AccountField.openingBalance] = 'اكتب رقم صحيح.';
  }
  if (form.isCard &&
      form.creditLimit.trim().isNotEmpty &&
      parsePiastres(form.creditLimit) == null) {
    errors[AccountField.creditLimit] = 'اكتب الحد الائتماني رقم.';
  }
  return errors;
}

Json _fields(AccountForm form) => {
  'name': form.name.trim(),
  'kind': form.kind.api,
  'institution': form.institution.isEmpty ? null : form.institution,
  'last4': form.last4.isEmpty ? null : form.last4,
  'openingBalance': form.openingPiastres ?? 0,
  'creditLimit': form.isCard ? parsePiastres(form.creditLimit) : null,
  'excludeFromTotal': form.excludeFromTotal,
};

Json toCreateAccountBody(AccountForm form) => {
  ..._fields(form),
  'currency': form.currency,
};

/// The currency of an existing account cannot change.
Json toUpdateAccountBody(AccountForm form) => _fields(form);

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
