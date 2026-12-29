import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/goal_models.dart';

/// The icons a goal can wear, in the order the picker lists them.
const goalIcons = {
  'shield': Lucide.shield,
  'car': Lucide.car,
  'home': Lucide.home,
  'gift': Lucide.gift,
  'laptop': Lucide.laptop,
  'plane': Lucide.plane,
  'heart': Lucide.heart,
  'book': Lucide.book,
  'phone': Lucide.phone,
  'ring': Lucide.ring,
  'baby': Lucide.baby,
  'tools': Lucide.tools,
  'game': Lucide.game,
  'chart': Lucide.chart,
  'sparkles': Lucide.spark,
};

const goalTones = [
  'green',
  'blue',
  'orange',
  'amber',
  'pink',
  'violet',
  'teal',
  'red',
  'gray',
];

LucideIconData goalIcon(String key) => goalIcons[key] ?? Lucide.spark;

/// Green while a goal is on its way, amber when it needs a bigger contribution.
Color goalBarColor(Goal goal) => goal.status == GoalStatus.behind
    ? NasehColors.accent500
    : NasehColors.brand500;

String monthYear(DateTime date) => formatPattern('MMMM y', date);

String dayMonth(DateTime date) => formatPattern('d MMMM', date.toLocal());

/// "شهر", "شهرين", "3 شهور" or "12 شهر".
String monthCount(int months) => switch (months) {
  1 => tr('شهر', '1 month'),
  2 => tr('شهرين', '2 months'),
  <= 10 => tr('${formatCount(months)} شهور', '$months months'),
  _ => tr('${formatCount(months)} شهر', '$months months'),
};

/// "هدف واحد", "هدفين", "3 أهداف" or "12 هدف".
String goalCount(int goals) => switch (goals) {
  1 => tr('هدف واحد', '1 goal'),
  2 => tr('هدفين', '2 goals'),
  <= 10 => tr('${formatCount(goals)} أهداف', '$goals goals'),
  _ => tr('${formatCount(goals)} هدف', '$goals goals'),
};

/// One line under a goal's bar: what to set aside, or why it is late.
String goalHint(Goal goal) {
  if (goal.isDone) return tr('الهدف اتحقق', 'Goal reached');
  final monthly = goal.monthlyContribution;
  final shortfall = goal.shortfall ?? 0;
  if (goal.deadline != null && shortfall > 0) {
    return tr(
      'زوّد ${formatAmount(shortfall)} في الشهر علشان توصل في الميعاد',
      'Add ${formatAmount(shortfall)} a month to reach your goal on time',
    );
  }
  if (monthly > 0 && goal.deadline != null) {
    return tr(
      'حوّل ${formatAmount(monthly)} كل شهر وتوصل في الميعاد',
      'Save ${formatAmount(monthly)} a month to reach your goal on time',
    );
  }
  if (monthly > 0 && goal.etaDate != null) {
    return tr(
      'حوّل ${formatAmount(monthly)} كل شهر وتوصل ${monthYear(goal.etaDate!)}',
      'Save ${formatAmount(monthly)} a month to reach your goal by ${monthYear(goal.etaDate!)}',
    );
  }
  return tr(
    'حدّد مبلغ شهري علشان نعرف هتوصل إمتى',
    'Set a monthly amount to see when you will reach your goal',
  );
}

/// "3 شهور مصاريف · مارس 2027", or the note and deadline of a custom goal.
String goalSubtitle(Goal goal, {int? emergencyMonths}) {
  final parts = [
    if (goal.isEmergency && emergencyMonths != null)
      tr(
        '${monthCount(emergencyMonths)} مصاريف',
        '${monthCount(emergencyMonths)} of expenses',
      )
    else if (goal.note != null && goal.note!.isNotEmpty)
      goal.note!,
    if (goal.deadline != null) monthYear(goal.deadline!),
  ];
  return joinDetails(parts);
}

/// "5 شهور", how long ago the goal was started, at least a month.
String goalAge(Goal goal, {DateTime? now}) {
  final current = now ?? DateTime.now();
  final created = goal.createdAt;
  final months =
      (current.year - created.year) * 12 + current.month - created.month;
  return monthCount(months < 1 ? 1 : months);
}
