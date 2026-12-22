import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/plan_models.dart';
import '../../goals/presentation/goal_style.dart';

Color healthColor(HealthStatus status) => switch (status) {
  HealthStatus.good => NasehColors.brand600,
  HealthStatus.fair => NasehColors.warning500,
  HealthStatus.poor => NasehColors.danger500,
  HealthStatus.unknown => NasehColors.ink400,
};

/// The colour of the word beside the score on the dark card.
Color healthLabelColor(String? label) => switch (label) {
  'EXCELLENT' || 'GOOD' => NasehColors.brand400,
  'FAIR' => NasehColors.accent500,
  'POOR' => NasehColors.danger500,
  _ => NasehColors.ink400,
};

const healthTitles = {
  HealthKey.savingsRate: 'الادخار',
  HealthKey.emergencyFund: 'الطوارئ',
  HealthKey.debtLoad: 'الديون',
  HealthKey.fixedCosts: 'الالتزامات',
  HealthKey.budgetAdherence: 'الميزانيات',
};

const healthIcons = {
  HealthKey.savingsRate: Lucide.trend,
  HealthKey.emergencyFund: Lucide.shield,
  HealthKey.debtLoad: Lucide.users,
  HealthKey.fixedCosts: Lucide.homeBill,
  HealthKey.budgetAdherence: Lucide.pie,
};

/// The order the pillars are laid out in, reading right to left.
const healthOrder = [
  HealthKey.savingsRate,
  HealthKey.emergencyFund,
  HealthKey.fixedCosts,
  HealthKey.debtLoad,
  HealthKey.budgetAdherence,
];

/// Fixed costs and debts are better the lower they are.
bool lowerIsBetter(HealthKey key) =>
    key == HealthKey.fixedCosts || key == HealthKey.debtLoad;

String _number(double value) {
  final rounded = (value * 10).round() / 10;
  return rounded == rounded.roundToDouble()
      ? formatCount(rounded.round())
      : rounded.toString();
}

/// "20%" or "1.5 شهر", the measured figure of a pillar.
String healthValue(HealthComponent component) {
  final value = component.value;
  if (value == null) return '—';
  return component.inMonths ? '${_number(value)} شهر' : '${_number(value)}%';
}

/// "الهدف 20%" or "أقل من 35%": what the pillar aims for.
String healthGoal(HealthComponent component) {
  final target = _number(component.target);
  final unit = component.inMonths
      ? (component.target == 1 ? 'شهر' : 'شهور')
      : '%';
  final figure = component.inMonths ? '$target $unit' : '$target%';
  final head = lowerIsBetter(component.key) ? 'أقل من' : 'الهدف';
  return '$head $figure';
}

const bucketTitles = {
  BucketKey.essentials: 'ضروريات',
  BucketKey.wants: 'رغبات',
  BucketKey.savings: 'ادخار',
  BucketKey.investments: 'استثمار',
  BucketKey.debts: 'سداد ديون',
};

/// One plain line on what goes in each part of the split.
const bucketNotes = {
  BucketKey.essentials: 'أكل، إيجار، فواتير، مواصلات',
  BucketKey.wants: 'خروج، لبس، طلبات، اشتراكات',
  BucketKey.savings: 'فلوس على جنب للطوارئ وأهدافك',
  BucketKey.investments: 'دهب، صناديق، شهادات، أسهم',
  BucketKey.debts: 'أقساط وسلف عليك',
};

/// Each part of the split keeps one colour in charts and legends.
const bucketColors = {
  BucketKey.essentials: NasehColors.info500,
  BucketKey.wants: NasehColors.pink500,
  BucketKey.savings: NasehColors.brand500,
  BucketKey.investments: NasehColors.violet500,
  BucketKey.debts: NasehColors.orange500,
};

const strategyTitles = {
  PlanStrategy.rule503020: 'قاعدة 50 / 30 / 20',
  PlanStrategy.payYourselfFirst: 'ادخر الأول',
};

/// The one sentence that tells the strategies apart.
const strategyLines = {
  PlanStrategy.rule503020:
      'نص دخلك للضروريات، 30% لنفسك، و20% تتحوش. تقسيمة ثابتة وسهلة.',
  PlanStrategy.payYourselfFirst:
      'أول ما تقبض تشيل نسبة الادخار اللي تختارها، والباقي يتقسم على الضروريات والرغبات.',
};

const investmentTitles = {
  InvestmentKind.gold: 'دهب',
  InvestmentKind.fund: 'صناديق استثمار',
  InvestmentKind.certificate: 'شهادات وودايع',
  InvestmentKind.stock: 'أسهم',
  InvestmentKind.yieldProduct: 'منتجات بعائد',
  InvestmentKind.realEstate: 'عقارات',
  InvestmentKind.crypto: 'كريبتو',
  InvestmentKind.other: 'حاجة تانية',
};

const investmentColors = {
  InvestmentKind.gold: NasehColors.accent500,
  InvestmentKind.fund: NasehColors.violet500,
  InvestmentKind.certificate: NasehColors.brand500,
  InvestmentKind.stock: NasehColors.info500,
  InvestmentKind.yieldProduct: NasehColors.teal500,
  InvestmentKind.realEstate: NasehColors.orange500,
  InvestmentKind.crypto: NasehColors.pink500,
  InvestmentKind.other: NasehColors.ink400,
};

const investmentIcons = {
  InvestmentKind.gold: Lucide.gold,
  InvestmentKind.fund: Lucide.pie,
  InvestmentKind.certificate: Lucide.savings,
  InvestmentKind.stock: Lucide.trend,
  InvestmentKind.yieldProduct: Lucide.coin,
  InvestmentKind.realEstate: Lucide.home,
  InvestmentKind.crypto: Lucide.bitcoin,
  InvestmentKind.other: Lucide.briefcase,
};

Color bucketColor(BucketStatus status) => switch (status) {
  BucketStatus.onTrack => NasehColors.brand500,
  BucketStatus.over => NasehColors.danger500,
  BucketStatus.behind => NasehColors.warning500,
};

const bucketStatusLabels = {
  BucketStatus.onTrack: 'ماشي كويس',
  BucketStatus.over: 'عديت الحد',
  BucketStatus.behind: 'متأخر',
};

String planDate(DateTime date) => dayMonth(date);
