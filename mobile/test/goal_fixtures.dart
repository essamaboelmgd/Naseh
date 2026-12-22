/// Sample goals, plan and safe-to-spend answers shaped like the API's.
library;

import 'package:naseh/core/network/api_client.dart';

Json goalJson({
  String id = 'goal-1',
  String kind = 'CUSTOM',
  String name = 'مصيف الساحل',
  String icon = 'sparkles',
  String tone = 'green',
  String? note,
  bool priority = false,
  int target = 800000,
  int saved = 650000,
  int monthly = 25000,
  String? deadline = '2027-07-31',
  int? monthsLeft = 7,
  int? monthlyNeeded,
  int shortfall = 0,
  String? etaDate = '2027-06-30',
  int? etaMonths = 6,
  String status = 'ON_TRACK',
  String? completedAt,
  int? monthsToComplete,
  bool archived = false,
  String createdAt = '2026-07-14T10:00:00.000Z',
}) => {
  'id': id,
  'kind': kind,
  'name': name,
  'icon': icon,
  'tone': tone,
  'note': note,
  'priority': priority,
  'targetAmount': target,
  'savedAmount': saved,
  'remainingAmount': target - saved,
  'percent': target == 0 ? 0 : (saved * 100 ~/ target).clamp(0, 100),
  'monthlyContribution': monthly,
  'deadline': deadline,
  'monthsLeft': monthsLeft,
  'monthlyNeeded': monthlyNeeded ?? (monthly + shortfall),
  'shortfall': deadline == null ? null : shortfall,
  'etaDate': etaDate,
  'etaMonths': etaMonths,
  'status': status,
  'completedAt': completedAt,
  'monthsToComplete': monthsToComplete,
  'lastContributionAt': '2026-12-01T10:00:00.000Z',
  'archived': archived,
  'createdAt': createdAt,
};

Json contributionJson({
  String id = 'con-1',
  String goalId = 'goal-1',
  String type = 'DEPOSIT',
  int amount = 25000,
  Json? account,
  String? note,
  String occurredAt = '2026-12-01T10:00:00.000Z',
}) => {
  'id': id,
  'goalId': goalId,
  'type': type,
  'amount': amount,
  'account': account,
  'note': note,
  'occurredAt': occurredAt,
  'createdAt': occurredAt,
};

Json goalSummaryJson({
  int activeCount = 2,
  int completedCount = 0,
  int saved = 0,
  int target = 0,
  int percent = 0,
  int planned = 0,
  String? nearestId,
  Json? lastCompleted,
  List<Json>? recent,
}) => {
  'activeCount': activeCount,
  'completedCount': completedCount,
  'totalSaved': saved,
  'totalTarget': target,
  'percent': percent,
  'plannedMonthly': planned,
  'nearestId': nearestId,
  'lastCompleted': lastCompleted,
  'series': [
    for (var i = 0; i < 12; i++)
      {
        'month':
            '${i < 7 ? 2026 : 2027}-${((i + 6) % 12 + 1).toString().padLeft(2, '0')}',
        'saved': saved ~/ 2 + i * 40000,
        'projected': i >= 6,
      },
  ],
  'recentContributions': recent ?? const <Json>[],
};

List<Json> sampleGoals() => [
  goalJson(id: 'goal-trip', saved: 650000, priority: true),
  goalJson(
    id: 'goal-laptop',
    name: 'لابتوب جديد',
    icon: 'laptop',
    tone: 'blue',
    target: 3500000,
    saved: 900000,
    monthly: 200000,
    deadline: null,
    etaDate: '2027-07-31',
  ),
];

Json goalListJson(List<Json> goals, {Json? summary}) {
  final active = [
    for (final goal in goals)
      if (goal['status'] != 'DONE' && goal['archived'] != true) goal,
  ];
  return {
    'goals': goals,
    'summary': summary ?? goalSummaryJson(activeCount: active.length),
  };
}

Json goalDetailJson(Json goal, {List<Json>? contributions}) => {
  'goal': goal,
  'contributions':
      contributions ??
      [
        contributionJson(
          goalId: goal['id']! as String,
          account: contributionAccountJson(),
        ),
      ],
};

Json contributionAccountJson({
  String id = 'acc-insta',
  String name = 'إنستاباي',
  String kind = 'WALLET',
}) => {'id': id, 'name': name, 'kind': kind, 'currency': 'EGP'};

Json healthComponentJson(
  String key, {
  required int? score,
  required String status,
  required num? value,
  required num target,
  String unit = 'PERCENT',
  int weight = 20,
  String reason = 'سبب',
}) => {
  'key': key,
  'weight': weight,
  'score': score,
  'status': status,
  'value': value,
  'target': target,
  'unit': unit,
  'reason': {'code': 'X', 'text': reason},
};

Json healthJson({int? score = 72, int? delta = 6}) => {
  'score': score,
  'label': score == null ? null : 'GOOD',
  'labelText': score == null ? null : 'كويس',
  'previousScore': score == null || delta == null ? null : score - delta,
  'delta': delta,
  'period': {
    'start': '2026-11-25T00:00:00.000Z',
    'end': '2026-12-25T00:00:00.000Z',
  },
  'components': [
    healthComponentJson(
      'SAVINGS_RATE',
      score: 100,
      status: 'GOOD',
      value: 20,
      target: 20,
      reason: 'بتدخر 20% من دخلك، والهدف 20%',
    ),
    healthComponentJson(
      'EMERGENCY_FUND',
      score: 50,
      status: 'FAIR',
      value: 1.5,
      target: 3,
      unit: 'MONTHS',
      weight: 25,
      reason: 'الطوارئ بتغطي 1.5 شهر من 3',
    ),
    healthComponentJson(
      'DEBT_LOAD',
      score: 60,
      status: 'FAIR',
      value: 0.3,
      target: 1,
      unit: 'MONTHS',
      weight: 15,
      reason: 'ديونك بتساوي 0.3 شهر من دخلك',
    ),
    healthComponentJson(
      'FIXED_COSTS',
      score: 100,
      status: 'GOOD',
      value: 28,
      target: 35,
      weight: 20,
      reason: 'الالتزامات 28% من الدخل، أقل من 35%',
    ),
    healthComponentJson(
      'BUDGET_ADHERENCE',
      score: 85,
      status: 'GOOD',
      value: 85,
      target: 100,
      weight: 20,
      reason: 'فيه ميزانيات قربت توصل للحد',
    ),
  ],
  'nextStep': score != null && score < 80
      ? {
          'component': 'EMERGENCY_FUND',
          'message':
              'علشان توصل لـ 80: كمّل صندوق الطوارئ لـ 3 شهور، وقلل الطلبات.',
        }
      : null,
};

Json planJson({
  String strategy = 'RULE_50_30_20',
  Json? health,
  List<Json>? insights,
  bool emergencyGoal = true,
  Json? allocation,
  List<Json>? buckets,
  Json? investment,
  List<Json>? investmentSplit,
}) => {
  'currency': 'EGP',
  'period': {
    'start': '2026-11-25T00:00:00.000Z',
    'end': '2026-12-25T00:00:00.000Z',
    'salaryDay': 25,
    'daysLeft': 11,
  },
  'settings': {
    'strategy': strategy,
    'savingsPercent': 20,
    'expectedIncome': 1200000,
    'emergencyMonths': 3,
    'allocation': allocation,
    'investmentPercent': 50,
    'investmentSplit': investmentSplit,
  },
  'strategies': [
    {
      'code': 'RULE_50_30_20',
      'split': {'essentials': 50, 'wants': 30, 'savings': 20},
      'amounts': {'essentials': 600000, 'wants': 360000, 'savings': 240000},
    },
    {
      'code': 'PAY_YOURSELF_FIRST',
      'split': {'essentials': 50, 'wants': 30, 'savings': 20},
      'amounts': {'essentials': 600000, 'wants': 360000, 'savings': 240000},
    },
  ],
  'income': {'expected': 1200000, 'source': 'PLAN', 'received': 1200000},
  'obligations': {
    'total': 336000,
    'paid': 120000,
    'unpaid': 216000,
    'percentOfIncome': 28.0,
  },
  'goals': {
    'plannedMonthly': 240000,
    'items': [
      {
        'goalId': 'goal-trip',
        'name': 'مصيف الساحل',
        'icon': 'sparkles',
        'tone': 'green',
        'monthlyContribution': 25000,
        'status': 'ON_TRACK',
      },
    ],
  },
  'budgets': {'count': 2, 'monthlyTotal': 370000},
  'discretionary': {'pool': 624000, 'spent': 410000, 'remaining': 214000},
  'buckets':
      buckets ??
      [
        {
          'key': 'ESSENTIALS',
          'percent': 50,
          'planned': 600000,
          'spent': 480000,
          'status': 'ON_TRACK',
        },
        {
          'key': 'WANTS',
          'percent': 30,
          'planned': 360000,
          'spent': 390000,
          'status': 'OVER',
        },
        {
          'key': 'SAVINGS',
          'percent': 20,
          'planned': 240000,
          'spent': 150000,
          'status': 'BEHIND',
        },
      ],
  'investment':
      investment ??
      {
        'source': 'SAVINGS_SHARE',
        'percentOfSavings': 50,
        'planned': 120000,
        'remainingSavings': 120000,
        'split': [
          {'kind': 'GOLD', 'percent': 50, 'amount': 60000},
          {'kind': 'FUND', 'percent': 30, 'amount': 36000},
          {'kind': 'CERTIFICATE', 'percent': 20, 'amount': 24000},
        ],
      },
  'emergency': {
    'goalId': emergencyGoal ? 'goal-emergency' : null,
    'saved': emergencyGoal ? 1800000 : 0,
    'target': emergencyGoal ? 3000000 : null,
    'months': emergencyGoal ? 1.5 : null,
    'targetMonths': 3,
    'monthlySpending': 1200000,
    'spendingMonths': 3,
    'recommendedTarget': 3600000,
    'etaDate': emergencyGoal ? '2027-03-31' : null,
  },
  'timeline': [
    {
      'type': 'INCOME',
      'date': '2026-12-25',
      'title': 'مرتب',
      'amount': 1200000,
      'status': 'EXPECTED',
      'kind': null,
      'recurringId': null,
    },
    {
      'type': 'OBLIGATION',
      'date': '2026-12-17',
      'title': 'النت · WE',
      'amount': -45000,
      'status': 'PENDING',
      'kind': 'BILL',
      'recurringId': 'rec-net',
    },
    {
      'type': 'GOALS',
      'date': null,
      'title': null,
      'amount': -240000,
      'status': 'PENDING',
      'kind': null,
      'recurringId': null,
    },
    {
      'type': 'LEFTOVER',
      'date': null,
      'title': null,
      'amount': 624000,
      'status': 'PENDING',
      'kind': null,
      'recurringId': null,
    },
  ],
  'health': health ?? healthJson(),
  'insights':
      insights ??
      [
        {
          'code': 'EMERGENCY_LOW',
          'text': 'صندوق الطوارئ لسه تحت 3 شهور مصاريف، كمّله الأول',
        },
      ],
};

Json safeToSpendJson({
  String status = 'OK',
  int available = 38000,
  int allowance = 45000,
  int spentToday = 7000,
  int daysLeft = 11,
}) => {
  'currency': 'EGP',
  'period': {
    'start': '2026-11-25T00:00:00.000Z',
    'end': '2026-12-25T00:00:00.000Z',
    'salaryDay': 25,
    'daysLeft': daysLeft,
  },
  'availableToday': available,
  'dailyAllowance': allowance,
  'spentToday': spentToday,
  'status': status,
  'inputs': {
    'expectedIncome': 1200000,
    'incomeSource': 'PLAN',
    'obligationsTotal': 336000,
    'obligationsUnpaid': 216000,
    'goalContributions': 240000,
    'pool': 624000,
    'spentThisPeriod': 410000,
    'remaining': 214000,
    'overspent': 0,
  },
};
