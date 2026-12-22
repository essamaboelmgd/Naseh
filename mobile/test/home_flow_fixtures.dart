import 'package:naseh/features/finance/data/finance_models.dart';

import 'finance_fixtures.dart';

/// 500 earned on day 1 and 44 spent by day 6, so the net is 456.
Dashboard flowDashboard() {
  final daily = [
    for (var day = 1; day <= 8; day++)
      {
        'date': '2026-12-${day.toString().padLeft(2, '0')}',
        'income': 50000,
        'spending': day < 4
            ? 0
            : day < 6
            ? 1500
            : 4400,
        'dayIncome': day == 1 ? 50000 : 0,
        'daySpending': switch (day) {
          4 => 1500,
          6 => 2900,
          _ => 0,
        },
        'dayNet':
            (day == 1 ? 50000 : 0) -
            switch (day) {
              4 => 1500,
              6 => 2900,
              _ => 0,
            },
      },
  ];
  return Dashboard.fromJson({
    ...dashboardJson(),
    'income': {'total': 50000, 'previous': 0, 'changePercent': null},
    'spending': {'total': 4400, 'previous': 0, 'changePercent': null},
    'net': {'total': 45600, 'previous': 0},
    'daily': daily,
  });
}

/// The same month with spending ahead of income, so the net is negative.
Dashboard overspentDashboard() => Dashboard.fromJson({
  ...dashboardJson(),
  'income': {'total': 10000, 'previous': 0, 'changePercent': null},
  'spending': {'total': 25000, 'previous': 0, 'changePercent': null},
  'net': {'total': -15000, 'previous': 0},
});
