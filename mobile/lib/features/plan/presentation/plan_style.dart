import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/plan_models.dart';
import '../../goals/presentation/goal_style.dart';
import '../../../core/localization/app_language.dart';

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

Map<HealthKey, String> get healthTitles => {
  HealthKey.savingsRate: tr('الادخار', 'Savings'),
  HealthKey.emergencyFund: tr('الطوارئ', 'Emergency fund'),
  HealthKey.debtLoad: tr('الديون', 'Debts'),
  HealthKey.fixedCosts: tr('الالتزامات', 'Bills'),
  HealthKey.budgetAdherence: tr('الميزانيات', 'Budgets'),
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
  return component.inMonths
      ? tr('${_number(value)} شهر', '${_number(value)} months')
      : '${_number(value)}%';
}

/// "الهدف 20%" or "أقل من 35%": what the pillar aims for.
String healthGoal(HealthComponent component) {
  final target = _number(component.target);
  final unit = component.inMonths
      ? (component.target == 1 ? tr('شهر', 'month') : tr('شهور', 'months'))
      : '%';
  final figure = component.inMonths ? '$target $unit' : '$target%';
  final head = lowerIsBetter(component.key)
      ? tr('أقل من', 'Less than')
      : tr('الهدف', 'Goal');
  return '$head $figure';
}

Map<BucketKey, String> get bucketTitles => {
  BucketKey.essentials: tr('ضروريات', 'Needs'),
  BucketKey.wants: tr('رغبات', 'Wants'),
  BucketKey.savings: tr('ادخار', 'Savings'),
  BucketKey.investments: tr('استثمار', 'Investing'),
  BucketKey.debts: tr('سداد ديون', 'Paying debts'),
};

/// One plain line on what goes in each part of the split.
Map<BucketKey, String> get bucketNotes => {
  BucketKey.essentials: tr(
    'أكل، إيجار، فواتير، مواصلات',
    'Food, rent, bills, transport',
  ),
  BucketKey.wants: tr(
    'خروج، لبس، طلبات، اشتراكات',
    'Outings, clothes, delivery, subscriptions',
  ),
  BucketKey.savings: tr(
    'فلوس على جنب للطوارئ وأهدافك',
    'Money set aside for emergencies and goals',
  ),
  BucketKey.investments: tr(
    'دهب، صناديق، شهادات، أسهم',
    'Gold, funds, certificates, stocks',
  ),
  BucketKey.debts: tr('أقساط وسلف عليك', 'Instalments and loans you owe'),
};

/// Each part of the split keeps one colour in charts and legends.
const bucketColors = {
  BucketKey.essentials: NasehColors.info500,
  BucketKey.wants: NasehColors.pink500,
  BucketKey.savings: NasehColors.brand500,
  BucketKey.investments: NasehColors.violet500,
  BucketKey.debts: NasehColors.orange500,
};

Map<PlanStrategy, String> get strategyTitles => {
  PlanStrategy.rule503020: tr('قاعدة 50 / 30 / 20', 'The 50 / 30 / 20 rule'),
  PlanStrategy.payYourselfFirst: tr('ادخر الأول', 'Save first'),
};

/// The one sentence that tells the strategies apart.
Map<PlanStrategy, String> get strategyLines => {
  PlanStrategy.rule503020: tr(
    'نص دخلك للضروريات، 30% لنفسك، و20% تتحوش. تقسيمة ثابتة وسهلة.',
    'Half your income for needs, 30% for yourself and 20% saved. A fixed, simple split.',
  ),
  PlanStrategy.payYourselfFirst: tr(
    'أول ما تقبض تشيل نسبة الادخار اللي تختارها، والباقي يتقسم على الضروريات والرغبات.',
    'As soon as you are paid, set aside the savings share you choose; the rest is shared between needs and wants.',
  ),
};

Map<InvestmentKind, String> get investmentTitles => {
  InvestmentKind.gold: tr('دهب', 'Gold'),
  InvestmentKind.fund: tr('صناديق استثمار', 'Investment funds'),
  InvestmentKind.certificate: tr('شهادات وودايع', 'Certificates and deposits'),
  InvestmentKind.stock: tr('أسهم', 'Stocks'),
  InvestmentKind.yieldProduct: tr('منتجات بعائد', 'Yield products'),
  InvestmentKind.realEstate: tr('عقارات', 'Real estate'),
  InvestmentKind.crypto: tr('كريبتو', 'Crypto'),
  InvestmentKind.other: tr('حاجة تانية', 'Other'),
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

Map<BucketStatus, String> get bucketStatusLabels => {
  BucketStatus.onTrack: tr('ماشي كويس', 'On track'),
  BucketStatus.over: tr('عديت الحد', 'Over budget'),
  BucketStatus.behind: tr('متأخر', 'Overdue'),
};

String planDate(DateTime date) => dayMonth(date);
