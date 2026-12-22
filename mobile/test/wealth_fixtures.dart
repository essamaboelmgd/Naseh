/// Net worth, gold and holdings shaped like frames D4, D5 and D6.
library;

import 'package:flutter_test/flutter_test.dart' show Fake;
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/finance/data/investment_type_models.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';

Json changeJson(int amount, int? bp, {String? since}) => {
  'amount': amount,
  'bp': bp,
  'since': ?since,
};

Json holdingJson({
  String id = 'holding-1',
  String kind = 'STOCK',
  String? name,
  String? symbol,
  int? karat,
  String goldForm = '',
  String? quantity,
  int? averageCost,
  int? costBasis,
  int value = 0,
  String priceStatus = 'FRESH',
  int? profit,
  int? profitBp,
  int? dayChangeBp,
  Json? certificate,
  String? note,
  bool closed = false,
}) => {
  'id': id,
  'kind': kind,
  'name': name,
  'symbol': symbol,
  'karat': karat,
  'goldForm': goldForm,
  'unit': 'NONE',
  'quantity': quantity,
  'averageCost': averageCost,
  'costBasis': costBasis,
  'unitPrice': null,
  'value': value,
  'valueSource': 'PRICE',
  'valueAsOf': null,
  'priceStatus': priceStatus,
  'profit': profit,
  'profitBp': profitBp,
  'realizedProfit': 0,
  'dayChangeAmount': null,
  'dayChangeBp': dayChangeBp,
  'weekChangeBp': null,
  'certificate': certificate,
  'note': note,
  'closed': closed,
  'closedAt': null,
  'createdAt': '2026-10-01T10:00:00.000Z',
  'updatedAt': '2026-12-01T10:00:00.000Z',
};

Json certificateJson({
  int principal = 5000000,
  int rateBp = 2700,
  String end = '2027-03-15',
  int? monthlyIncome = 112500,
  String status = 'ACTIVE',
}) => {
  'principal': principal,
  'annualRateBp': rateBp,
  'startDate': '2026-03-15',
  'endDate': end,
  'payoutFrequency': 'MONTHLY',
  'status': status,
  'termDays': 365,
  'elapsedDays': 275,
  'daysToMaturity': 90,
  'accruedInterest': 0,
  'paidInterest': 0,
  'unpaidInterest': 0,
  'totalInterest': 1350000,
  'payoutAmount': monthlyIncome,
  'monthlyIncome': monthlyIncome,
  'lastPayoutDate': null,
  'nextPayoutDate': null,
};

Json alertJson({
  String id = 'alert-1',
  String kind = 'GOLD',
  String symbol = '21',
  String direction = 'BELOW',
  int target = 390000,
  String status = 'ACTIVE',
}) => {
  'id': id,
  'kind': kind,
  'symbol': symbol,
  'name': null,
  'direction': direction,
  'target': target,
  'enabled': status != 'PAUSED',
  'status': status,
  'currentPrice': 399000,
  'priceStale': false,
  'triggeredAt': null,
  'triggeredPrice': null,
  'createdAt': '2026-12-01T10:00:00.000Z',
};

/// Frame D4: 186,400 net worth, 168,000 of it gold.
Json netWorthJson({
  int netWorth = 18640000,
  Json? change,
  List<Json>? allocation,
  int liabilities = 6515000,
  List<Json>? items,
  List<int>? series,
  bool stale = false,
  List<Json> otherCurrencies = const [],
  String range = '3m',
}) => {
  'currency': 'EGP',
  'asOf': '2026-12-14T10:00:00.000Z',
  'netWorth': netWorth,
  'assetsTotal': 25155000,
  'liabilitiesTotal': liabilities,
  'range': range,
  'change': change ?? changeJson(980000, 550, since: '2026-09-14'),
  'monthChange': null,
  'allocation':
      allocation ??
      [
        {
          'class': 'GOLD',
          'total': 16800000,
          'shareBp': 6678,
          'count': 1,
          'grams': '42',
        },
        {
          'class': 'CASH_BANK',
          'total': 2115000,
          'shareBp': 841,
          'count': 4,
          'grams': null,
        },
        {
          'class': 'CERTIFICATE',
          'total': 5000000,
          'shareBp': 1988,
          'count': 1,
          'grams': null,
        },
        {
          'class': 'STOCK',
          'total': 1240000,
          'shareBp': 493,
          'count': 2,
          'grams': null,
        },
      ],
  'liabilities': {
    'total': liabilities,
    'items':
        items ??
        [
          {
            'kind': 'CREDIT_CARD',
            'sourceId': 'acc-card',
            'name': 'كارت CIB',
            'amount': 860000,
            'last4': '4821',
            'personName': null,
            'paidCount': null,
            'totalCount': null,
            'remainingCount': null,
            'dueDate': '2026-12-28',
          },
          {
            'kind': 'INSTALLMENT',
            'sourceId': 'rec-1',
            'name': 'قسط الثلاجة',
            'amount': 2400000,
            'last4': null,
            'personName': null,
            'paidCount': 4,
            'totalCount': 12,
            'remainingCount': 8,
            'dueDate': null,
          },
          {
            'kind': 'DEBT',
            'sourceId': 'debt-1',
            'name': 'سلفة',
            'amount': 3255000,
            'last4': null,
            'personName': 'أحمد',
            'paidCount': null,
            'totalCount': null,
            'remainingCount': null,
            'dueDate': null,
          },
        ],
  },
  'series': [
    for (final (i, v) in (series ?? _growth).indexed)
      {
        'date': '2026-11-${(i + 1).toString().padLeft(2, '0')}',
        'netWorth': v,
        'assets': v,
        'liabilities': 0,
      },
  ],
  'pricesStale': stale,
  'otherCurrencies': otherCurrencies,
};

const _growth = [
  17660000,
  17700000,
  17690000,
  17800000,
  17850000,
  17900000,
  17880000,
  18000000,
  18050000,
  18100000,
  18090000,
  18200000,
  18300000,
  18280000,
  18400000,
  18450000,
  18500000,
  18600000,
  18640000,
];

Json _karat(int karat, int price, int day, String grams, int value) => {
  'karat': karat,
  'pricePerGram': price,
  'dayChange': changeJson(day, 80),
  'weekChange': null,
  'grams': grams,
  'value': value,
};

/// Frame D5: 42 grams worth 168,000, two alerts.
Json goldJson({
  bool hasPrice = true,
  int? pound,
  List<Json>? holdings,
  List<Json>? alerts,
}) => {
  'hasPrice': hasPrice,
  'asOf': hasPrice ? '2026-12-14T10:30:00' : null,
  'stale': false,
  'value': 16800000,
  'cost': 15000000,
  'profit': 1800000,
  'profitBp': 1200,
  'totalGrams': '42',
  'weekChangeBp': hasPrice ? 240 : null,
  'dayChangeAmount': 150000,
  'karats': [
    _karat(24, 456000, 3500, '10', 4560000),
    _karat(21, 399000, 3000, '30', 11970000),
    _karat(18, 342000, 2600, '2', 684000),
  ],
  'pound': {
    'pricePerPound': pound,
    'dayChange': pound == null ? null : changeJson(24500, 80),
    'pieces': pound == null ? '0' : '2',
    'value': 0,
  },
  'holdings': holdings ?? const [],
  'alerts':
      alerts ??
      [
        alertJson(),
        alertJson(
          id: 'alert-2',
          direction: 'ABOVE',
          target: 420000,
          status: 'PAUSED',
        ),
      ],
};

Json holdingSummaryJson({
  int count = 4,
  int value = 7580000,
  int invested = 6795000,
  int profit = 785000,
  int? profitBp = 1160,
  int fixed = 112500,
  bool stale = false,
}) => {
  'count': count,
  'value': value,
  'invested': invested,
  'profit': profit,
  'profitBp': profitBp,
  'realizedProfit': 0,
  'dayChangeAmount': 0,
  'monthlyFixedIncome': fixed,
  'pricesStale': stale,
  'byKind': const <Json>[],
};

final comi = holdingJson(
  id: 'h-comi',
  name: 'CIB',
  symbol: 'COMI',
  quantity: '40',
  averageCost: 7200,
  costBasis: 288000,
  value: 336000,
  dayChangeBp: 420,
  profit: 48000,
);

final tmgh = holdingJson(
  id: 'h-tmgh',
  name: 'طلعت مصطفى',
  symbol: 'TMGH',
  quantity: '150',
  value: 904000,
  dayChangeBp: -110,
);

final nbeCertificate = holdingJson(
  id: 'h-cert',
  kind: 'CERTIFICATE',
  name: 'شهادة الأهلي 27%',
  value: 5000000,
  certificate: certificateJson(),
);

final bitcoin = holdingJson(
  id: 'h-btc',
  kind: 'CRYPTO',
  name: 'Bitcoin',
  symbol: 'BTC',
  quantity: '0.0042',
  value: 1340000,
  dayChangeBp: 680,
);

Json goldHoldingJson({
  String id = 'h-gold',
  int karat = 21,
  String quantity = '30',
  int value = 11970000,
}) => holdingJson(
  id: id,
  kind: 'GOLD',
  karat: karat,
  goldForm: 'GRAMS',
  quantity: quantity,
  averageCost: 380000,
  costBasis: 11400000,
  value: value,
  profit: 570000,
  profitBp: 500,
);

Json investmentTypeJson({
  required String id,
  required String kind,
  required String nameAr,
  String? nameEn,
  bool active = true,
  int? rateBp,
  List<String> payoutOptions = const [],
}) => {
  'id': id,
  'kind': kind,
  'nameAr': nameAr,
  'nameEn': nameEn ?? nameAr,
  'active': active,
  'defaultAnnualRateBp': rateBp,
  'payoutOptions': payoutOptions,
};

/// A catalogue shaped like the admin's: gold, an EGX30 fund, a bank
/// certificate and a platform product.
final investmentCatalogue = [
  investmentTypeJson(
    id: 'type-egx30',
    kind: 'FUND',
    nameAr: 'صندوق مؤشر EGX30',
    nameEn: 'EGX30 index fund',
  ),
  investmentTypeJson(
    id: 'type-nbe3',
    kind: 'CERTIFICATE',
    nameAr: 'شهادة الأهلي الثلاثية',
    nameEn: 'NBE 3-year certificate',
    rateBp: 2700,
    payoutOptions: ['MONTHLY', 'QUARTERLY', 'AT_MATURITY'],
  ),
  investmentTypeJson(
    id: 'type-thndr',
    kind: 'YIELD_PRODUCT',
    nameAr: 'عائد يومي على Thndr',
    nameEn: 'Thndr daily yield',
    rateBp: 2000,
    payoutOptions: ['DAILY', 'MONTHLY'],
  ),
  investmentTypeJson(
    id: 'type-old',
    kind: 'STOCK',
    nameAr: 'نوع متوقف',
    active: false,
  ),
];

Json yieldProductJson({
  int principal = 10000000,
  int annualRateBp = 2000,
  String payoutFrequency = 'MONTHLY',
  int accruedInterest = 82192,
  String? nextPeriodDate = '2027-01-15',
  int? nextPeriodInterest = 166667,
}) => {
  'principal': principal,
  'annualRateBp': annualRateBp,
  'startDate': '2026-11-15',
  'payoutFrequency': payoutFrequency,
  'accruedInterest': accruedInterest,
  'nextPeriodDate': nextPeriodDate,
  'nextPeriodInterest': nextPeriodInterest,
};

final thndrProduct = {
  ...holdingJson(
    id: 'h-thndr',
    kind: 'YIELD_PRODUCT',
    name: 'عائد شهري على Thndr',
    value: 10000000,
  ),
  'valueSource': 'RATE',
  'investmentTypeId': 'type-thndr',
  'platform': 'Thndr',
  'yieldHandling': 'PAYOUT',
  'payoutAccountId': 'acc-1',
  'yieldProduct': yieldProductJson(),
};

Json holdingListJson(List<Json> holdings, {Json? summary}) => {
  'holdings': holdings,
  'summary': summary ?? holdingSummaryJson(count: holdings.length),
};

/// A wealth repository with fixed answers that records what was written.
class FakeWealth extends Fake implements WealthRepository {
  FakeWealth({
    Json? netWorthData,
    Json? goldData,
    List<Json>? investments,
    Json? summary,
    this.manual = const [],
    this.quotes = const [],
    this.createError,
    this.types = const [],
  }) : netWorthData = netWorthData ?? netWorthJson(),
       goldData = goldData ?? goldJson(),
       investmentData = investments ?? [comi, tmgh, nbeCertificate, bitcoin],
       summaryData = summary;

  final Json netWorthData;
  final Json goldData;
  final List<Json> investmentData;
  final Json? summaryData;
  final List<Json> manual;
  final List<Json> quotes;

  /// Thrown by the next create, to test plan limits and validation.
  final ApiException? createError;

  /// The investment catalogue, as `GET /investment-types` returns its items.
  final List<Json> types;

  final ranges = <NetWorthRange>[];
  final created = <Json>[];
  final updated = <(String, Json)>[];
  final deleted = <String>[];
  final trades = <(String, TradeType, Json)>[];
  final createdAlerts = <Json>[];
  final alertUpdates = <(String, Json)>[];
  final deletedAlerts = <String>[];

  @override
  Future<NetWorth> netWorth(NetWorthRange range) async {
    ranges.add(range);
    return NetWorth.fromJson({...netWorthData, 'range': range.api});
  }

  @override
  Future<GoldOverview> gold() async => GoldOverview.fromJson(goldData);

  @override
  Future<HoldingList> holdings(
    List<HoldingKind> kinds, {
    bool includeClosed = false,
  }) async {
    final wanted = kinds.map((kind) => kind.api).toSet();
    final source = kinds.contains(HoldingKind.realEstate)
        ? manual
        : investmentData;
    final rows = [
      for (final row in source)
        if (wanted.contains(row['kind'])) row,
    ];
    return HoldingList.fromJson(
      holdingListJson(
        rows,
        summary: summaryData ?? holdingSummaryJson(count: rows.length),
      ),
    );
  }

  @override
  Future<List<InvestmentType>> investmentTypes() async =>
      parseInvestmentTypes({'types': types});

  @override
  Future<HoldingDetail> holdingDetail(String id) async {
    final row = [
      ...investmentData,
      ...manual,
      ...(goldData['holdings']! as List<Object?>).cast<Json>(),
    ].firstWhere((row) => row['id'] == id);
    return HoldingDetail.fromJson({'holding': row, 'trades': const <Json>[]});
  }

  @override
  Future<Holding> createHolding(Json body) async {
    final error = createError;
    if (error != null) throw error;
    created.add(body);
    return Holding.fromJson(
      holdingJson(id: 'new', kind: body['kind']! as String),
    );
  }

  @override
  Future<Holding> updateHolding(String id, Json body) async {
    updated.add((id, body));
    return Holding.fromJson(holdingJson(id: id));
  }

  @override
  Future<void> deleteHolding(String id) async => deleted.add(id);

  @override
  Future<HoldingDetail> trade(String id, TradeType type, Json body) async {
    trades.add((id, type, body));
    return holdingDetail(id);
  }

  @override
  Future<List<PriceQuote>> prices(PriceKind kind) async => [
    for (final row in quotes)
      if (row['kind'] == kind.api) PriceQuote.fromJson(row),
  ];

  @override
  Future<PriceAlert> createAlert(Json body) async {
    createdAlerts.add(body);
    return PriceAlert.fromJson(alertJson());
  }

  @override
  Future<PriceAlert> updateAlert(String id, Json body) async {
    alertUpdates.add((id, body));
    return PriceAlert.fromJson(alertJson(id: id));
  }

  @override
  Future<void> deleteAlert(String id) async => deletedAlerts.add(id);
}
