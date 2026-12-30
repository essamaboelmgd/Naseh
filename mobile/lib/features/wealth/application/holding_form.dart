import 'package:intl/intl.dart' show DateFormat;

import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/investment_type_models.dart';
import '../../finance/data/wealth_models.dart';
import 'yield_rules.dart';
import '../../../core/localization/app_language.dart';

enum HoldingField {
  name,
  symbol,
  quantity,
  cost,
  principal,
  rate,
  dates,
  manualValue,
  payoutAccount,
}

typedef HoldingErrors = Map<HoldingField, String>;

/// Whether the typed cost is for one unit or for everything bought.
enum CostMode { perUnit, total }

final _dateKey = DateFormat('yyyy-MM-dd');

const goldKarats = [24, 21, 18];

/// Decimals the quantity of a kind may carry: grams 3, pounds 2, shares 0,
/// coins 8.
int quantityDecimals(HoldingKind kind, {bool pound = false}) => switch (kind) {
  HoldingKind.gold => pound ? 2 : 3,
  HoldingKind.stock => 0,
  _ => 8,
};

/// The typed quantity as a clean decimal string, or null when it is not a
/// positive number with few enough decimals.
String? parseQuantity(String text, {required int decimals}) {
  final normalized = normalizeNumberText(text);
  final match = RegExp(r'^(\d{1,10})(?:\.(\d{1,8}))?$').firstMatch(normalized);
  if (match == null) return null;
  final fraction = match.group(2);
  if (fraction != null && fraction.length > decimals) return null;
  final whole = int.parse(match.group(1)!);
  final isZero = whole == 0 && (fraction == null || int.parse(fraction) == 0);
  return isZero ? null : normalized;
}

/// "27" or "27.5" typed as a yearly rate, as basis points (2700, 2750).
int? parseRateBp(String text) {
  final match = RegExp(
    r'^(\d{1,3})(?:\.(\d{1,2}))?$',
  ).firstMatch(normalizeNumberText(text));
  if (match == null) return null;
  final bp =
      int.parse(match.group(1)!) * 100 +
      int.parse((match.group(2) ?? '').padRight(2, '0'));
  return bp >= 1 && bp <= 10000 ? bp : null;
}

/// A cost that may be zero, such as a gift.
int? parseCost(String text) {
  final value = parseSignedPiastres(text);
  return value == null || value < 0 ? null : value;
}

/// Everything the add and edit asset sheet collects.
class HoldingForm {
  const HoldingForm({
    required this.kind,
    this.pound = false,
    this.karat = 21,
    this.name = '',
    this.symbol = '',
    this.quantity = '',
    this.costMode = CostMode.perUnit,
    this.cost = '',
    this.note = '',
    this.principal = '',
    this.rate = '',
    this.startDate,
    this.endDate,
    this.payout = PayoutFrequency.monthly,
    this.manualValue = '',
    this.investmentTypeId,
    this.yieldHandling = YieldHandling.manual,
    this.payoutAccountId,
  });

  /// A new holding of [kind], filled from the catalogue entry [type] when
  /// one was picked: its name, suggested rate and first offered schedule.
  factory HoldingForm.start(
    HoldingKind kind, {
    InvestmentType? type,
    required bool english,
    DateTime? today,
  }) {
    final rate = type?.defaultAnnualRateBp;
    final choices = payoutChoices(kind, type);
    final payout = choices.isEmpty ? PayoutFrequency.monthly : choices.first;
    return HoldingForm(
      kind: kind,
      name: type?.name(english: english) ?? '',
      rate: rate == null ? '' : _plainBp(rate),
      startDate: kind == HoldingKind.yieldProduct ? today : null,
      payout: payout,
      investmentTypeId: type?.id,
      yieldHandling: fitYieldHandling(
        defaultYieldHandling(kind),
        yieldHandlingChoices(kind, payout),
      ),
    );
  }

  factory HoldingForm.editing(Holding holding) {
    final certificate = holding.certificate;
    final product = holding.yieldProduct;
    final principal = certificate?.principal ?? product?.principal;
    final rate = certificate?.annualRateBp ?? product?.annualRateBp;
    return HoldingForm(
      kind: holding.kind,
      pound: holding.isPound,
      karat: holding.karat ?? 21,
      name: holding.name ?? '',
      symbol: holding.symbol ?? '',
      quantity: holding.quantity == null ? '' : _plain(holding.quantity!),
      note: holding.note ?? '',
      principal: principal == null ? '' : toInputText(principal),
      rate: rate == null ? '' : _plainBp(rate),
      startDate: certificate?.startDate ?? product?.startDate,
      endDate: certificate?.endDate,
      payout:
          certificate?.payoutFrequency ??
          product?.payoutFrequency ??
          PayoutFrequency.monthly,
      manualValue: holding.kind.isManual ? toInputText(holding.value) : '',
      investmentTypeId: holding.investmentTypeId,
      yieldHandling: holding.yieldHandling,
      payoutAccountId: holding.payoutAccountId,
    );
  }

  final HoldingKind kind;
  final bool pound;
  final int karat;
  final String name;
  final String symbol;
  final String quantity;
  final CostMode costMode;
  final String cost;
  final String note;
  final String principal;
  final String rate;
  final DateTime? startDate;
  final DateTime? endDate;
  final PayoutFrequency payout;
  final String manualValue;
  final String? investmentTypeId;
  final YieldHandling yieldHandling;

  /// The account [YieldHandling.payout] interest goes to.
  final String? payoutAccountId;

  HoldingForm copyWith({
    HoldingKind? kind,
    bool? pound,
    int? karat,
    String? name,
    String? symbol,
    String? quantity,
    CostMode? costMode,
    String? cost,
    String? note,
    String? principal,
    String? rate,
    DateTime? startDate,
    DateTime? endDate,
    PayoutFrequency? payout,
    String? manualValue,
    YieldHandling? yieldHandling,
    String? Function()? payoutAccountId,
  }) => HoldingForm(
    kind: kind ?? this.kind,
    pound: pound ?? this.pound,
    karat: karat ?? this.karat,
    name: name ?? this.name,
    symbol: symbol ?? this.symbol,
    quantity: quantity ?? this.quantity,
    costMode: costMode ?? this.costMode,
    cost: cost ?? this.cost,
    note: note ?? this.note,
    principal: principal ?? this.principal,
    rate: rate ?? this.rate,
    startDate: startDate ?? this.startDate,
    endDate: endDate ?? this.endDate,
    payout: payout ?? this.payout,
    manualValue: manualValue ?? this.manualValue,
    investmentTypeId: investmentTypeId,
    yieldHandling: yieldHandling ?? this.yieldHandling,
    payoutAccountId: payoutAccountId == null
        ? this.payoutAccountId
        : payoutAccountId(),
  );

  /// Moves to [frequency] and keeps the interest handling one it allows.
  HoldingForm withPayout(PayoutFrequency frequency) => copyWith(
    payout: frequency,
    yieldHandling: fitYieldHandling(
      yieldHandling,
      yieldHandlingChoices(kind, frequency),
    ),
  );

  bool get paysToAccount =>
      kind.earnsRate && yieldHandling == YieldHandling.payout;
}

String _plain(String quantity) => quantity.contains('.')
    ? quantity.replaceFirst(RegExp(r'0+$'), '').replaceFirst(RegExp(r'\.$'), '')
    : quantity;

String _plainBp(int bp) {
  final fraction = bp % 100;
  return fraction == 0
      ? '${bp ~/ 100}'
      : '${bp ~/ 100}.${fraction.toString().padLeft(2, '0').replaceFirst(RegExp(r'0$'), '')}';
}

final _symbolPattern = {
  HoldingKind.stock: RegExp(r'^[A-Z0-9.]{1,12}$'),
  HoldingKind.crypto: RegExp(r'^[A-Z0-9]{2,10}$'),
};

String normalizedSymbol(String text) => text.trim().toUpperCase();

/// Problems with [form], by field. An edit may leave the cost empty.
HoldingErrors validateHolding(HoldingForm form, {bool editing = false}) {
  final errors = <HoldingField, String>{};
  final kind = form.kind;

  if (kind == HoldingKind.stock || kind == HoldingKind.crypto) {
    if (!_symbolPattern[kind]!.hasMatch(normalizedSymbol(form.symbol))) {
      errors[HoldingField.symbol] = kind == HoldingKind.stock
          ? tr(
              'اختار السهم من القايمة، أو اكتب رمزه زي COMI.',
              'Choose a stock from the list, or type its symbol, like COMI.',
            )
          : tr(
              'اكتب رمز العملة بحروف إنجليزي، زي BTC.',
              'Enter the coin symbol in English letters, like BTC.',
            );
    }
  }
  if ((kind.earnsRate || kind.isManual) && form.name.trim().isEmpty) {
    errors[HoldingField.name] = tr('اكتب اسم.', 'Enter a name.');
  }
  if (kind.isTraded) {
    final decimals = quantityDecimals(kind, pound: form.pound);
    if (parseQuantity(form.quantity, decimals: decimals) == null) {
      errors[HoldingField.quantity] = decimals == 0
          ? tr(
              'اكتب عدد صحيح أكبر من صفر.',
              'Enter a whole number greater than zero.',
            )
          : tr(
              'اكتب كمية أكبر من صفر وأقصاها $decimals ${decimals == 1 ? 'رقم' : 'أرقام'} بعد العلامة.',
              'Enter a quantity above zero with at most $decimals ${decimals == 1 ? 'digit' : 'digits'} after the point.',
            );
    }
    final cost = form.cost.trim();
    final costOk = form.costMode == CostMode.total
        ? parseCost(cost) != null
        : parsePiastres(cost) != null;
    if (!(editing && cost.isEmpty) && !costOk) {
      errors[HoldingField.cost] = form.costMode == CostMode.total
          ? tr(
              'اكتب التكلفة، ممكن تكون صفر.',
              'Enter the cost. It can be zero.',
            )
          : tr(
              'اكتب سعر الوحدة أكبر من صفر.',
              'Enter a unit price greater than zero.',
            );
    }
  }
  if (kind.earnsRate) {
    if (parsePiastres(form.principal) == null) {
      errors[HoldingField.principal] = kind == HoldingKind.certificate
          ? tr('اكتب مبلغ الشهادة.', 'Enter the certificate amount.')
          : tr('اكتب المبلغ اللي حطيته.', 'Enter the amount you put in.');
    }
    if (parseRateBp(form.rate) == null) {
      errors[HoldingField.rate] = tr(
        'اكتب العائد السنوي، زي 27.',
        'Enter the annual rate, for example 27.',
      );
    }
    if (form.paysToAccount && form.payoutAccountId == null) {
      errors[HoldingField.payoutAccount] = tr(
        'اختار الحساب اللي هيستلم العائد.',
        'Choose the account that receives the return.',
      );
    }
  }
  if (kind == HoldingKind.yieldProduct && form.startDate == null) {
    errors[HoldingField.dates] = tr(
      'اختار تاريخ البداية.',
      'Choose the start date.',
    );
  }
  if (kind == HoldingKind.certificate) {
    final start = form.startDate;
    final end = form.endDate;
    if (start == null || end == null) {
      errors[HoldingField.dates] = tr(
        'اختار تاريخ البداية والنهاية.',
        'Choose the start and end dates.',
      );
    } else if (!end.isAfter(start)) {
      errors[HoldingField.dates] = tr(
        'النهاية لازم تكون بعد البداية.',
        'The end must be after the start.',
      );
    }
  }
  if (kind.isManual) {
    if (parsePiastres(form.manualValue) == null) {
      errors[HoldingField.manualValue] = tr(
        'اكتب قيمته دلوقتي.',
        'Enter its current value.',
      );
    }
    final cost = form.cost.trim();
    if (cost.isNotEmpty && parseCost(cost) == null) {
      errors[HoldingField.cost] = tr(
        'اكتب مبلغ صح، أو سيبه فاضي.',
        'Enter a valid amount or leave it blank.',
      );
    }
  }
  return errors;
}

Json _costFields(HoldingForm form) {
  final cost = form.cost.trim();
  if (cost.isEmpty) return const {};
  return form.costMode == CostMode.total
      ? {'totalCost': parseCost(cost)!}
      : {'averageCost': parsePiastres(cost)!};
}

String? _noteOrNull(HoldingForm form) =>
    form.note.trim().isEmpty ? null : form.note.trim();

/// The rate terms shared by the create and update bodies.
Json _rateTerms(HoldingForm form) => {
  'principal': parsePiastres(form.principal)!,
  'annualRateBp': parseRateBp(form.rate)!,
  'startDate': _dateKey.format(form.startDate!),
  if (form.kind == HoldingKind.certificate)
    'endDate': _dateKey.format(form.endDate!),
  'payoutFrequency': form.payout.api,
  'yieldHandling': form.yieldHandling.api,
};

/// The body for `POST /holdings`.
Json toHoldingBody(HoldingForm form) {
  final kind = form.kind;
  final name = form.name.trim();
  final decimals = quantityDecimals(kind, pound: form.pound);
  final body = switch (kind) {
    HoldingKind.gold => {
      'kind': kind.api,
      'goldForm': form.pound ? 'POUND' : 'GRAMS',
      if (!form.pound) 'karat': form.karat,
      'quantity': parseQuantity(form.quantity, decimals: decimals)!,
      ..._costFields(form),
      'note': _noteOrNull(form),
    },
    HoldingKind.stock || HoldingKind.crypto => {
      'kind': kind.api,
      'symbol': normalizedSymbol(form.symbol),
      if (name.isNotEmpty) 'name': name,
      'quantity': parseQuantity(form.quantity, decimals: decimals)!,
      ..._costFields(form),
      'note': _noteOrNull(form),
    },
    HoldingKind.certificate || HoldingKind.yieldProduct => {
      'kind': kind.api,
      'name': name,
      ..._rateTerms(form),
      if (form.paysToAccount) 'payoutAccountId': form.payoutAccountId,
      'note': _noteOrNull(form),
    },
    HoldingKind.realEstate || HoldingKind.other || HoldingKind.fund => {
      'kind': kind.api,
      'name': name,
      'manualValue': parsePiastres(form.manualValue)!,
      if (form.cost.trim().isNotEmpty) 'totalCost': parseCost(form.cost)!,
      'note': _noteOrNull(form),
    },
  };
  return {...body, 'investmentTypeId': ?form.investmentTypeId};
}

/// The body for `PATCH /holdings/:id`; a trade is not recorded by this.
Json toHoldingUpdate(HoldingForm form) {
  final kind = form.kind;
  final name = form.name.trim();
  return {
    'name': name.isEmpty ? null : name,
    'note': _noteOrNull(form),
    if (kind.isTraded) ...{
      'quantity': parseQuantity(
        form.quantity,
        decimals: quantityDecimals(kind, pound: form.pound),
      )!,
      ..._costFields(form),
    },
    if (kind.earnsRate) ...{
      ..._rateTerms(form),
      'payoutAccountId': form.paysToAccount ? form.payoutAccountId : null,
    },
    if (kind.isManual) ...{
      'manualValue': parsePiastres(form.manualValue)!,
      if (form.cost.trim().isNotEmpty) 'totalCost': parseCost(form.cost)!,
    },
  };
}

enum TradeField { quantity, amount }

typedef TradeErrors = Map<TradeField, String>;

/// What the buy and sell sheet collects.
class TradeForm {
  const TradeForm({
    required this.holding,
    required this.type,
    this.quantity = '',
    this.amountMode = CostMode.total,
    this.amount = '',
    this.accountId,
  });

  final Holding holding;
  final TradeType type;
  final String quantity;
  final CostMode amountMode;
  final String amount;

  /// The account the trade is paid from or into, once the API accepts one.
  final String? accountId;

  TradeForm copyWith({
    String? quantity,
    CostMode? amountMode,
    String? amount,
    String? accountId,
  }) => TradeForm(
    holding: holding,
    type: type,
    quantity: quantity ?? this.quantity,
    amountMode: amountMode ?? this.amountMode,
    amount: amount ?? this.amount,
    accountId: accountId ?? this.accountId,
  );

  int get decimals => quantityDecimals(holding.kind, pound: holding.isPound);
}

/// With [allowNothing] a price of zero passes: a gift being corrected.
TradeErrors validateTrade(TradeForm form, {bool allowNothing = false}) {
  final errors = <TradeField, String>{};
  if (parseQuantity(form.quantity, decimals: form.decimals) == null) {
    errors[TradeField.quantity] = form.decimals == 0
        ? tr(
            'اكتب عدد صحيح أكبر من صفر.',
            'Enter a whole number greater than zero.',
          )
        : tr('اكتب كمية أكبر من صفر.', 'Enter a quantity greater than zero.');
  }
  final amount = allowNothing
      ? parseCost(form.amount)
      : parsePiastres(form.amount);
  if (amount == null) {
    errors[TradeField.amount] = form.amountMode == CostMode.total
        ? tr('اكتب إجمالي المبلغ.', 'Enter the total amount.')
        : tr('اكتب سعر الوحدة.', 'Enter the unit price.');
  }
  return errors;
}

Json toTradeBody(TradeForm form) => {
  'quantity': parseQuantity(form.quantity, decimals: form.decimals)!,
  if (form.amountMode == CostMode.total)
    'totalAmount': parsePiastres(form.amount)!
  else
    'unitPrice': parsePiastres(form.amount)!,
  'accountId': ?form.accountId,
};

enum AlertField { symbol, target }

typedef AlertErrors = Map<AlertField, String>;

const goldAlertSymbols = ['24', '21', '18', 'POUND'];

/// What the price alert sheet collects.
class AlertForm {
  const AlertForm({
    required this.kind,
    this.symbol = '21',
    this.direction = AlertDirection.below,
    this.target = '',
  });

  factory AlertForm.editing(PriceAlert alert) => AlertForm(
    kind: alert.kind,
    symbol: alert.symbol,
    direction: alert.direction,
    target: toInputText(alert.target),
  );

  final PriceKind kind;
  final String symbol;
  final AlertDirection direction;
  final String target;

  AlertForm copyWith({
    PriceKind? kind,
    String? symbol,
    AlertDirection? direction,
    String? target,
  }) => AlertForm(
    kind: kind ?? this.kind,
    symbol: symbol ?? this.symbol,
    direction: direction ?? this.direction,
    target: target ?? this.target,
  );
}

AlertErrors validateAlert(AlertForm form) {
  final errors = <AlertField, String>{};
  final symbol = normalizedSymbol(form.symbol);
  final valid = switch (form.kind) {
    PriceKind.gold => goldAlertSymbols.contains(symbol),
    PriceKind.stock => RegExp(r'^[A-Z0-9.]{1,12}$').hasMatch(symbol),
    PriceKind.crypto => RegExp(r'^[A-Z0-9]{2,10}$').hasMatch(symbol),
  };
  if (!valid) {
    errors[AlertField.symbol] = tr(
      'اكتب رمز صح، زي COMI.',
      'Enter a valid symbol, like COMI.',
    );
  }
  if (parsePiastres(form.target) == null) {
    errors[AlertField.target] = tr(
      'اكتب السعر اللي عايز تتنبه عنده.',
      'Enter the price to be alerted at.',
    );
  }
  return errors;
}

Json toAlertBody(AlertForm form) => {
  'kind': form.kind.api,
  'symbol': normalizedSymbol(form.symbol),
  'direction': form.direction.api,
  'target': parsePiastres(form.target)!,
};

Json toAlertUpdate(AlertForm form) => {
  'direction': form.direction.api,
  'target': parsePiastres(form.target)!,
};
