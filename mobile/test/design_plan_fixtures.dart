/// Goals and plan shaped like the content of frames C3, C4 and C5.
library;

import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/finance/data/goal_models.dart';

import 'design_fixtures.dart';
import 'goal_fixtures.dart';

/// Frame C4: the emergency fund first, then three goals and a finished one.
List<Json> designGoals() => [
  goalJson(
    id: 'goal-emergency',
    kind: 'EMERGENCY',
    name: 'صندوق الطوارئ',
    icon: 'shield',
    tone: 'red',
    priority: true,
    target: 3000000,
    saved: 1800000,
    monthly: 150000,
    deadline: '2027-03-31',
    etaDate: '2027-03-31',
  ),
  goalJson(
    id: 'goal-car',
    name: 'مقدم عربية',
    icon: 'car',
    target: 8000000,
    saved: 1200000,
    monthly: 300000,
    deadline: null,
    etaDate: null,
    etaMonths: null,
  ),
  goalJson(id: 'goal-trip', status: 'BEHIND', deadline: '2027-07-31'),
  goalJson(
    id: 'goal-laptop',
    name: 'لابتوب جديد',
    icon: 'laptop',
    target: 3500000,
    saved: 900000,
    monthly: 200000,
    deadline: null,
    etaDate: null,
    etaMonths: null,
  ),
  goalJson(
    id: 'goal-phone',
    name: 'موبايل جديد',
    icon: 'phone',
    target: 1500000,
    saved: 1500000,
    monthly: 200000,
    status: 'DONE',
    completedAt: '2026-12-10T10:00:00.000Z',
    monthsToComplete: 7,
    deadline: null,
    etaDate: null,
    etaMonths: null,
  ),
];

Json designGoalSummary() => goalSummaryJson(
  activeCount: 4,
  completedCount: 1,
  saved: 4550000,
  target: 15800000,
  percent: 29,
  planned: 650000,
  nearestId: 'goal-trip',
  lastCompleted: designGoals().last,
  recent: [
    {
      ...contributionJson(
        id: 'con-r1',
        goalId: 'goal-trip',
        amount: 25000,
        note: 'إيداع شهري',
        account: contributionAccountJson(),
      ),
      'goalName': 'مصيف الساحل',
      'goalIcon': 'sparkles',
      'goalTone': 'green',
    },
  ],
);

/// Frame C5: two deposits on the seaside trip.
List<Json> designTripContributions() => [
  contributionJson(
    id: 'con-1',
    goalId: 'goal-trip',
    amount: 25000,
    note: 'إيداع شهري',
    account: contributionAccountJson(),
    occurredAt: '2026-12-01T10:00:00.000Z',
  ),
  contributionJson(
    id: 'con-2',
    goalId: 'goal-trip',
    amount: 100000,
    note: 'إيداع إضافي',
    account: contributionAccountJson(
      id: 'acc-cash',
      name: 'نقدي',
      kind: 'CASH',
    ),
    occurredAt: '2026-11-20T10:00:00.000Z',
  ),
];

class DesignPlanFinance extends DesignFinance {
  DesignPlanFinance({Json? plan, Json? safeToSpend})
    : super(
        goals: designGoals(),
        goalSummary: designGoalSummary(),
        plan: plan ?? planJson(),
      ) {
    dashboardData['goals'] = designGoals().take(3).toList();
    if (safeToSpend != null) dashboardData['safeToSpend'] = safeToSpend;
  }

  @override
  Future<GoalDetail> goalDetail(String id) async => GoalDetail.fromJson(
    goalDetailJson(
      goalData.firstWhere((json) => json['id'] == id),
      contributions: designTripContributions(),
    ),
  );
}
