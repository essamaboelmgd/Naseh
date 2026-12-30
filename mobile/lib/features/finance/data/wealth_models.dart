import '../../../core/network/api_client.dart' show Json;
import 'holding_terms.dart';
import 'json_helpers.dart';

export 'holding_terms.dart';

T _parseEnum<T extends Enum>(
  List<T> values,
  String Function(T) api,
  Object? v,
) => values.firstWhere((value) => api(value) == v);

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.parse(value as String);

enum NetWorthRange {
  month('1m'),
  quarter('3m'),
  half('6m'),
  year('1y'),
  all('all');

  const NetWorthRange(this.api);

  final String api;
}

/// What a figure moved by: piastres (or piastres a unit) and basis points.
class Change {
  const Change({required this.amount, required this.bp, this.since});

  factory Change.fromJson(Json json) => Change(
    amount: json['amount']! as int,
    bp: json['bp'] as int?,
    since: _date(json['since']),
  );

  static Change? maybe(Object? json) =>
      json == null ? null : Change.fromJson(jsonMap(json));

  final int amount;

  /// 550 is 5.50%. Null when the earlier figure was zero.
  final int? bp;

  /// The day the comparison starts from; only net worth carries it.
  final DateTime? since;
}

enum AssetClass {
  gold('GOLD'),
  cashBank('CASH_BANK'),
  certificate('CERTIFICATE'),
  stock('STOCK'),
  crypto('CRYPTO'),
  realEstate('REAL_ESTATE'),
  other('OTHER'),
  receivable('RECEIVABLE');

  const AssetClass(this.api);

  final String api;

  static AssetClass parse(Object? value) =>
      _parseEnum(values, (c) => c.api, value);
}

class AllocationSlice {
  const AllocationSlice({
    required this.assetClass,
    required this.total,
    required this.shareBp,
    required this.count,
    required this.grams,
  });

  factory AllocationSlice.fromJson(Json json) => AllocationSlice(
    assetClass: AssetClass.parse(json['class']),
    total: json['total']! as int,
    shareBp: json['shareBp']! as int,
    count: json['count']! as int,
    grams: json['grams'] as String?,
  );

  final AssetClass assetClass;
  final int total;

  /// Basis points of the assets total; every slice adds up to 10,000.
  final int shareBp;
  final int count;

  /// Gold only: the weight, as the API wrote it.
  final String? grams;
}

enum LiabilityKind {
  creditCard('CREDIT_CARD'),
  overdraft('OVERDRAFT'),
  debt('DEBT'),
  installment('INSTALLMENT');

  const LiabilityKind(this.api);

  final String api;

  static LiabilityKind parse(Object? value) =>
      _parseEnum(values, (k) => k.api, value);
}

class Liability {
  const Liability({
    required this.kind,
    required this.sourceId,
    required this.name,
    required this.amount,
    required this.last4,
    required this.personName,
    required this.paidCount,
    required this.totalCount,
    required this.remainingCount,
    required this.dueDate,
  });

  factory Liability.fromJson(Json json) => Liability(
    kind: LiabilityKind.parse(json['kind']),
    sourceId: json['sourceId']! as String,
    name: json['name']! as String,
    amount: json['amount']! as int,
    last4: json['last4'] as String?,
    personName: json['personName'] as String?,
    paidCount: json['paidCount'] as int?,
    totalCount: json['totalCount'] as int?,
    remainingCount: json['remainingCount'] as int?,
    dueDate: _date(json['dueDate']),
  );

  final LiabilityKind kind;
  final String sourceId;
  final String name;
  final int amount;
  final String? last4;
  final String? personName;
  final int? paidCount;
  final int? totalCount;
  final int? remainingCount;
  final DateTime? dueDate;
}

class NetWorthPoint {
  const NetWorthPoint({
    required this.date,
    required this.netWorth,
    required this.assets,
    required this.liabilities,
  });

  factory NetWorthPoint.fromJson(Json json) => NetWorthPoint(
    date: DateTime.parse(json['date']! as String),
    netWorth: json['netWorth']! as int,
    assets: json['assets']! as int,
    liabilities: json['liabilities']! as int,
  );

  final DateTime date;
  final int netWorth;
  final int assets;
  final int liabilities;
}

class CurrencyTotal {
  const CurrencyTotal({required this.currency, required this.total});

  factory CurrencyTotal.fromJson(Json json) => CurrencyTotal(
    currency: json['currency']! as String,
    total: json['total']! as int,
  );

  final String currency;
  final int total;
}

class CurrencyLiabilities {
  const CurrencyLiabilities({
    required this.currency,
    required this.total,
    required this.items,
  });

  factory CurrencyLiabilities.fromJson(Json json) => CurrencyLiabilities(
    currency: json['currency']! as String,
    total: json['total']! as int,
    items: jsonList(json['items'], Liability.fromJson),
  );

  final String currency;
  final int total;
  final List<Liability> items;
}

class NetWorth {
  const NetWorth({
    required this.currency,
    required this.netWorth,
    required this.assetsTotal,
    required this.liabilitiesTotal,
    required this.range,
    required this.change,
    required this.monthChange,
    required this.allocation,
    required this.liabilities,
    required this.series,
    required this.pricesStale,
    required this.otherCurrencies,
    this.otherCurrencyLiabilities = const [],
  });

  factory NetWorth.fromJson(Json json) {
    final liabilities = jsonMap(json['liabilities']);
    return NetWorth(
      currency: json['currency']! as String,
      netWorth: json['netWorth']! as int,
      assetsTotal: json['assetsTotal']! as int,
      liabilitiesTotal: liabilities['total']! as int,
      range: NetWorthRange.values.firstWhere((r) => r.api == json['range']),
      change: Change.maybe(json['change']),
      monthChange: Change.maybe(json['monthChange']),
      allocation: jsonList(json['allocation'], AllocationSlice.fromJson),
      liabilities: jsonList(liabilities['items'], Liability.fromJson),
      series: jsonList(json['series'], NetWorthPoint.fromJson),
      pricesStale: json['pricesStale']! as bool,
      otherCurrencies: jsonList(
        json['otherCurrencies'],
        CurrencyTotal.fromJson,
      ),
      otherCurrencyLiabilities: jsonListOrEmpty(
        json['otherCurrencyLiabilities'],
        CurrencyLiabilities.fromJson,
      ),
    );
  }

  final String currency;
  final int netWorth;
  final int assetsTotal;
  final int liabilitiesTotal;
  final NetWorthRange range;

  /// Over [range]; null on the first day.
  final Change? change;

  /// Against about a month ago.
  final Change? monthChange;
  final List<AllocationSlice> allocation;
  final List<Liability> liabilities;
  final List<NetWorthPoint> series;
  final bool pricesStale;
  final List<CurrencyTotal> otherCurrencies;
  final List<CurrencyLiabilities> otherCurrencyLiabilities;

  AllocationSlice? slice(AssetClass assetClass) =>
      allocation.where((s) => s.assetClass == assetClass).firstOrNull;
}

enum HoldingKind {
  gold('GOLD'),
  stock('STOCK'),
  certificate('CERTIFICATE'),
  realEstate('REAL_ESTATE'),
  crypto('CRYPTO'),
  other('OTHER'),
  fund('FUND'),
  yieldProduct('YIELD_PRODUCT');

  const HoldingKind(this.api);

  final String api;

  /// An unknown kind reads as [other] so a newer server cannot break a list.
  static HoldingKind parse(Object? value) => tryParse(value) ?? other;

  static HoldingKind? tryParse(Object? value) =>
      values.where((k) => k.api == value).firstOrNull;

  /// Certificates and platform products earn a fixed yearly rate.
  bool get earnsRate =>
      this == HoldingKind.certificate || this == HoldingKind.yieldProduct;

  /// Gold, stocks and crypto are counted in units and can be bought and sold.
  bool get isTraded =>
      this == HoldingKind.gold ||
      this == HoldingKind.stock ||
      this == HoldingKind.crypto;

  bool get isManual =>
      this == HoldingKind.realEstate ||
      this == HoldingKind.other ||
      this == HoldingKind.fund;
}

enum PriceStatus {
  fresh('FRESH'),
  stale('STALE'),
  missing('MISSING'),
  missingProvider('MISSING_PROVIDER'),
  notApplicable('NOT_APPLICABLE');

  const PriceStatus(this.api);

  final String api;

  static PriceStatus parse(Object? value) =>
      _parseEnum(values, (s) => s.api, value);
}

enum CertificateStatus {
  pending('PENDING'),
  active('ACTIVE'),
  matured('MATURED'),
  redeemed('REDEEMED');

  const CertificateStatus(this.api);

  final String api;

  static CertificateStatus parse(Object? value) =>
      _parseEnum(values, (s) => s.api, value);
}

class Certificate {
  const Certificate({
    required this.principal,
    required this.annualRateBp,
    required this.startDate,
    required this.endDate,
    required this.payoutFrequency,
    required this.status,
    required this.daysToMaturity,
    required this.accruedInterest,
    required this.payoutAmount,
    required this.monthlyIncome,
    required this.nextPayoutDate,
  });

  factory Certificate.fromJson(Json json) => Certificate(
    principal: json['principal']! as int,
    annualRateBp: json['annualRateBp']! as int,
    startDate: DateTime.parse(json['startDate']! as String),
    endDate: DateTime.parse(json['endDate']! as String),
    payoutFrequency: PayoutFrequency.tryParse(json['payoutFrequency']),
    status: CertificateStatus.parse(json['status']),
    daysToMaturity: json['daysToMaturity']! as int,
    accruedInterest: json['accruedInterest']! as int,
    payoutAmount: json['payoutAmount'] as int?,
    monthlyIncome: json['monthlyIncome'] as int?,
    nextPayoutDate: _date(json['nextPayoutDate']),
  );

  static Certificate? maybe(Object? json) =>
      json == null ? null : Certificate.fromJson(jsonMap(json));

  final int principal;

  /// 2700 is 27% a year.
  final int annualRateBp;
  final DateTime startDate;
  final DateTime endDate;

  /// Null for a schedule this build does not know yet.
  final PayoutFrequency? payoutFrequency;
  final CertificateStatus status;
  final int daysToMaturity;
  final int accruedInterest;
  final int? payoutAmount;
  final int? monthlyIncome;
  final DateTime? nextPayoutDate;
}

class Holding {
  const Holding({
    required this.id,
    required this.kind,
    required this.name,
    required this.symbol,
    required this.karat,
    required this.isPound,
    required this.quantity,
    required this.averageCost,
    required this.costBasis,
    required this.unitPrice,
    required this.value,
    required this.priceStatus,
    required this.profit,
    required this.profitBp,
    required this.realizedProfit,
    required this.dayChangeAmount,
    required this.dayChangeBp,
    required this.certificate,
    required this.note,
    required this.closed,
    this.redemption,
    this.investmentTypeId,
    this.platform,
    this.yieldHandling = YieldHandling.manual,
    this.payoutAccountId,
    this.yieldProduct,
    this.valueSource,
  });

  factory Holding.fromJson(Json json) => Holding(
    id: json['id']! as String,
    kind: HoldingKind.parse(json['kind']),
    name: json['name'] as String?,
    symbol: json['symbol'] as String?,
    karat: json['karat'] as int?,
    isPound: json['goldForm'] == 'POUND',
    quantity: json['quantity'] as String?,
    averageCost: json['averageCost'] as int?,
    costBasis: json['costBasis'] as int?,
    unitPrice: json['unitPrice'] as int?,
    value: json['value']! as int,
    priceStatus: PriceStatus.parse(json['priceStatus']),
    profit: json['profit'] as int?,
    profitBp: json['profitBp'] as int?,
    realizedProfit: json['realizedProfit']! as int,
    dayChangeAmount: json['dayChangeAmount'] as int?,
    dayChangeBp: json['dayChangeBp'] as int?,
    certificate: Certificate.maybe(json['certificate']),
    note: json['note'] as String?,
    closed: json['closed']! as bool,
    redemption: json['redemption'] == null
        ? null
        : CertificateRedemption.fromJson(jsonMap(json['redemption'])),
    investmentTypeId: json['investmentTypeId'] as String?,
    platform: json['platform'] as String?,
    yieldHandling: YieldHandling.parse(json['yieldHandling']),
    payoutAccountId: json['payoutAccountId'] as String?,
    yieldProduct: YieldProduct.maybe(json['yieldProduct']),
    valueSource: ValueSource.tryParse(json['valueSource']),
  );

  final String id;
  final HoldingKind kind;
  final String? name;
  final String? symbol;
  final int? karat;
  final bool isPound;

  /// A decimal string, as the API wrote it.
  final String? quantity;
  final int? averageCost;
  final int? costBasis;
  final int? unitPrice;
  final int value;
  final PriceStatus priceStatus;
  final int? profit;
  final int? profitBp;
  final int realizedProfit;
  final int? dayChangeAmount;
  final int? dayChangeBp;
  final Certificate? certificate;
  final String? note;
  final bool closed;
  final CertificateRedemption? redemption;

  /// The admin catalogue entry it was added from, when any.
  final String? investmentTypeId;

  /// Where it is held: Thndr, a bank, a broker.
  final String? platform;
  final YieldHandling yieldHandling;

  /// The account that receives [YieldHandling.payout] interest.
  final String? payoutAccountId;
  final YieldProduct? yieldProduct;

  /// Null for a source this build does not know yet.
  final ValueSource? valueSource;
}

class CertificateRedemption {
  const CertificateRedemption({
    required this.amount,
    required this.principalLoss,
  });
  factory CertificateRedemption.fromJson(Json json) => CertificateRedemption(
    amount: json['amount']! as int,
    principalLoss: json['principalLoss']! as int,
  );
  final int amount;
  final int principalLoss;
}

class KindTotal {
  const KindTotal({
    required this.kind,
    required this.count,
    required this.value,
  });

  factory KindTotal.fromJson(Json json) => KindTotal(
    kind: HoldingKind.parse(json['kind']),
    count: json['count']! as int,
    value: json['value']! as int,
  );

  final HoldingKind kind;
  final int count;
  final int value;
}

class HoldingsSummary {
  const HoldingsSummary({
    required this.count,
    required this.value,
    required this.invested,
    required this.profit,
    required this.profitBp,
    required this.realizedProfit,
    required this.dayChangeAmount,
    required this.monthlyFixedIncome,
    required this.pricesStale,
    required this.byKind,
  });

  factory HoldingsSummary.fromJson(Json json) => HoldingsSummary(
    count: json['count']! as int,
    value: json['value']! as int,
    invested: json['invested']! as int,
    profit: json['profit']! as int,
    profitBp: json['profitBp'] as int?,
    realizedProfit: json['realizedProfit']! as int,
    dayChangeAmount: json['dayChangeAmount']! as int,
    monthlyFixedIncome: json['monthlyFixedIncome']! as int,
    pricesStale: json['pricesStale']! as bool,
    byKind: jsonList(json['byKind'], KindTotal.fromJson),
  );

  final int count;
  final int value;
  final int invested;
  final int profit;
  final int? profitBp;
  final int realizedProfit;
  final int dayChangeAmount;
  final int monthlyFixedIncome;
  final bool pricesStale;
  final List<KindTotal> byKind;
}

class HoldingList {
  const HoldingList({required this.holdings, required this.summary});

  factory HoldingList.fromJson(Json json) => HoldingList(
    holdings: jsonList(json['holdings'], Holding.fromJson),
    summary: HoldingsSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Holding> holdings;
  final HoldingsSummary summary;

  List<Holding> ofKind(HoldingKind kind) => [
    for (final holding in holdings)
      if (holding.kind == kind) holding,
  ];
}

enum TradeType {
  buy('BUY'),
  sell('SELL');

  const TradeType(this.api);

  final String api;

  static TradeType parse(Object? value) =>
      _parseEnum(values, (t) => t.api, value);
}

class Trade {
  const Trade({
    required this.id,
    required this.type,
    required this.quantity,
    required this.amount,
    required this.unitPrice,
    required this.realizedProfit,
    required this.occurredAt,
    this.accountId,
    this.editable = false,
  });

  factory Trade.fromJson(Json json) => Trade(
    id: json['id']! as String,
    type: TradeType.parse(json['type']),
    quantity: json['quantity']! as String,
    amount: json['amount']! as int,
    unitPrice: json['unitPrice']! as int,
    realizedProfit: json['realizedProfit'] as int?,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    accountId: json['accountId'] as String?,
    editable: json['editable'] as bool? ?? false,
  );

  final String id;
  final TradeType type;
  final String quantity;
  final int amount;
  final int unitPrice;
  final int? realizedProfit;
  final DateTime occurredAt;

  /// The account the money moved through, if any.
  final String? accountId;

  /// Whether the server lets this trade be changed or removed.
  final bool editable;
}

class HoldingDetail {
  const HoldingDetail({
    required this.holding,
    required this.trades,
    this.yields,
  });

  factory HoldingDetail.fromJson(Json json) => HoldingDetail(
    holding: Holding.fromJson(jsonMap(json['holding'])),
    trades: jsonList(json['trades'], Trade.fromJson),
    yields: json['yields'] == null
        ? null
        : jsonList(json['yields'], HoldingDistribution.fromJson),
  );

  final Holding holding;
  final List<Trade> trades;
  final List<HoldingDistribution>? yields;
}

class HoldingDistribution {
  const HoldingDistribution({
    required this.id,
    required this.reinvested,
    required this.amount,
    required this.occurredAt,
    this.accountId,
  });
  factory HoldingDistribution.fromJson(Json json) => HoldingDistribution(
    id: json['id']! as String,
    reinvested: json['disposition'] == 'REINVESTED',
    amount: json['amount']! as int,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    accountId: json['accountId'] as String?,
  );
  final String id;
  final bool reinvested;
  final int amount;
  final DateTime occurredAt;
  final String? accountId;
}

class GoldKarat {
  const GoldKarat({
    required this.karat,
    required this.pricePerGram,
    required this.dayChange,
    required this.grams,
    required this.value,
  });

  factory GoldKarat.fromJson(Json json) => GoldKarat(
    karat: json['karat']! as int,
    pricePerGram: json['pricePerGram'] as int?,
    dayChange: Change.maybe(json['dayChange']),
    grams: json['grams']! as String,
    value: json['value']! as int,
  );

  final int karat;
  final int? pricePerGram;
  final Change? dayChange;
  final String grams;
  final int value;
}

class GoldPound {
  const GoldPound({
    required this.pricePerPound,
    required this.dayChange,
    required this.pieces,
    required this.value,
  });

  factory GoldPound.fromJson(Json json) => GoldPound(
    pricePerPound: json['pricePerPound'] as int?,
    dayChange: Change.maybe(json['dayChange']),
    pieces: json['pieces']! as String,
    value: json['value']! as int,
  );

  final int? pricePerPound;
  final Change? dayChange;

  /// Pounds held, "0" when none.
  final String pieces;
  final int value;
}

enum AlertDirection {
  above('ABOVE'),
  below('BELOW');

  const AlertDirection(this.api);

  final String api;

  static AlertDirection parse(Object? value) =>
      _parseEnum(values, (d) => d.api, value);
}

enum AlertStatus {
  active('ACTIVE'),
  paused('PAUSED'),
  triggered('TRIGGERED');

  const AlertStatus(this.api);

  final String api;

  static AlertStatus parse(Object? value) =>
      _parseEnum(values, (s) => s.api, value);
}

enum PriceKind {
  gold('GOLD'),
  stock('STOCK'),
  crypto('CRYPTO');

  const PriceKind(this.api);

  final String api;

  static PriceKind parse(Object? value) =>
      _parseEnum(values, (k) => k.api, value);
}

class PriceAlert {
  const PriceAlert({
    required this.id,
    required this.kind,
    required this.symbol,
    required this.name,
    required this.direction,
    required this.target,
    required this.enabled,
    required this.status,
    required this.currentPrice,
    required this.triggeredAt,
    required this.triggeredPrice,
  });

  factory PriceAlert.fromJson(Json json) => PriceAlert(
    id: json['id']! as String,
    kind: PriceKind.parse(json['kind']),
    symbol: json['symbol']! as String,
    name: json['name'] as String?,
    direction: AlertDirection.parse(json['direction']),
    target: json['target']! as int,
    enabled: json['enabled']! as bool,
    status: AlertStatus.parse(json['status']),
    currentPrice: json['currentPrice'] as int?,
    triggeredAt: _date(json['triggeredAt']),
    triggeredPrice: json['triggeredPrice'] as int?,
  );

  final String id;
  final PriceKind kind;
  final String symbol;
  final String? name;
  final AlertDirection direction;
  final int target;
  final bool enabled;
  final AlertStatus status;
  final int? currentPrice;
  final DateTime? triggeredAt;
  final int? triggeredPrice;
}

class GoldOverview {
  const GoldOverview({
    required this.hasPrice,
    required this.asOf,
    required this.stale,
    required this.value,
    required this.cost,
    required this.profit,
    required this.profitBp,
    required this.totalGrams,
    required this.weekChangeBp,
    required this.dayChangeAmount,
    required this.karats,
    required this.pound,
    required this.holdings,
    required this.alerts,
  });

  factory GoldOverview.fromJson(Json json) => GoldOverview(
    hasPrice: json['hasPrice']! as bool,
    asOf: _date(json['asOf']),
    stale: json['stale']! as bool,
    value: json['value']! as int,
    cost: json['cost']! as int,
    profit: json['profit']! as int,
    profitBp: json['profitBp'] as int?,
    totalGrams: json['totalGrams']! as String,
    weekChangeBp: json['weekChangeBp'] as int?,
    dayChangeAmount: json['dayChangeAmount']! as int,
    karats: jsonList(json['karats'], GoldKarat.fromJson),
    pound: GoldPound.fromJson(jsonMap(json['pound'])),
    holdings: jsonList(json['holdings'], Holding.fromJson),
    alerts: jsonList(json['alerts'], PriceAlert.fromJson),
  );

  final bool hasPrice;
  final DateTime? asOf;
  final bool stale;
  final int value;
  final int cost;
  final int profit;
  final int? profitBp;

  /// Raw grams, a pound counted as 8.
  final String totalGrams;
  final int? weekChangeBp;
  final int dayChangeAmount;
  final List<GoldKarat> karats;
  final GoldPound pound;
  final List<Holding> holdings;
  final List<PriceAlert> alerts;
}

class PriceQuote {
  const PriceQuote({
    required this.kind,
    required this.symbol,
    required this.name,
    required this.price,
    required this.stale,
    this.asOf,
  });

  factory PriceQuote.fromJson(Json json) => PriceQuote(
    kind: PriceKind.parse(json['kind']),
    symbol: json['symbol']! as String,
    name: json['name'] as String?,
    price: json['price']! as int,
    stale: json['stale']! as bool,
    asOf: DateTime.tryParse(json['asOf'] as String? ?? ''),
  );

  final PriceKind kind;
  final String symbol;
  final String? name;
  final int price;
  final bool stale;
  final DateTime? asOf;
}
