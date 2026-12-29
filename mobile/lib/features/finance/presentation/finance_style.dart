import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../data/debt_models.dart';
import '../data/finance_models.dart';

const _categoryIcons = {
  'food': Lucide.food,
  'cart': Lucide.cart,
  'bag': Lucide.bag,
  'car': Lucide.car,
  'bolt': Lucide.bolt,
  'home': Lucide.home,
  'heart': Lucide.heart,
  'book': Lucide.book,
  'game': Lucide.game,
  'phone': Lucide.phone,
  'gift': Lucide.gift,
  'repeat': Lucide.repeat,
  'receipt': Lucide.receipt,
  'dots': Lucide.more,
  'bank': Lucide.bank,
  'briefcase': Lucide.briefcase,
  'chart': Lucide.chart,
  'coffee': Lucide.coffee,
  'plane': Lucide.plane,
  'shirt': Lucide.shirt,
  'baby': Lucide.baby,
  'paw': Lucide.paw,
  'tools': Lucide.tools,
  'sparkles': Lucide.spark,
};

LucideIconData categoryIcon(String key) => _categoryIcons[key] ?? Lucide.tag;

class ToneColors {
  const ToneColors(this.background, this.foreground);

  final Color background;
  final Color foreground;
}

/// The CategoryIcon tones of the Components page, by the API's tone names.
const _tones = {
  'green': ToneColors(NasehColors.brand50, NasehColors.brand500),
  'blue': ToneColors(NasehColors.info50, NasehColors.info500),
  'orange': ToneColors(NasehColors.orange50, NasehExtraColors.food),
  'amber': ToneColors(NasehColors.warning50, NasehExtraColors.transport),
  'pink': ToneColors(NasehExtraColors.shoppingSoft, NasehExtraColors.shopping),
  'violet': ToneColors(NasehExtraColors.billsSoft, NasehExtraColors.bills),
  'teal': ToneColors(NasehExtraColors.funSoft, NasehExtraColors.fun),
  'red': ToneColors(NasehColors.danger50, NasehColors.danger500),
  'gray': ToneColors(NasehColors.bgSoft, NasehColors.ink900),
};

ToneColors toneColors(String tone) => _tones[tone] ?? _tones['gray']!;

LucideIconData accountKindIcon(AccountKind kind) => switch (kind) {
  AccountKind.bank => Lucide.bank,
  AccountKind.wallet => Lucide.wallet,
  AccountKind.cash => Lucide.cash,
  AccountKind.creditCard => Lucide.card,
  AccountKind.savings => Lucide.savings,
};

/// The icon tone of each kind of account, as on the design's account cards.
const accountKindTones = {
  AccountKind.bank: 'blue',
  AccountKind.wallet: 'green',
  AccountKind.cash: 'gray',
  AccountKind.creditCard: 'violet',
  AccountKind.savings: 'amber',
};

Map<AccountKind, String> get accountKindLabels => {
  AccountKind.bank: tr('حساب بنكي', 'Bank account'),
  AccountKind.wallet: tr('محفظة إلكترونية', 'Digital wallet'),
  AccountKind.cash: tr('كاش', 'Cash'),
  AccountKind.creditCard: tr('كارت ائتمان', 'Credit card'),
  AccountKind.savings: tr('توفير وشهادات', 'Savings and certificates'),
};

Map<AccountKind, String> get accountGroupLabels => {
  AccountKind.bank: tr('بنوك', 'Banks'),
  AccountKind.wallet: tr('محافظ إلكترونية', 'Digital wallets'),
  AccountKind.cash: tr('كاش', 'Cash'),
  AccountKind.creditCard: tr('ائتمان', 'Credit'),
  AccountKind.savings: tr('توفير', 'Savings'),
};

/// Order the accounts screen lists its groups in.
const accountGroupOrder = [
  AccountKind.bank,
  AccountKind.wallet,
  AccountKind.cash,
  AccountKind.creditCard,
  AccountKind.savings,
];

const accountGroupColors = {
  AccountKind.bank: NasehColors.brand500,
  AccountKind.wallet: NasehColors.info500,
  AccountKind.cash: NasehColors.warning500,
  AccountKind.creditCard: NasehColors.ink900,
  AccountKind.savings: NasehColors.violet500,
};

Map<TransactionType, String> get transactionTypeLabels => {
  TransactionType.expense: tr('مصروف', 'Expense'),
  TransactionType.income: tr('دخل', 'Income'),
  TransactionType.transfer: tr('تحويل', 'Transfer'),
  TransactionType.refund: tr('استرجاع', 'Refund'),
  TransactionType.adjustment: tr('تعديل رصيد', 'Balance adjustment'),
  TransactionType.debtOut: tr('دين طالع', 'Outgoing debt'),
  TransactionType.debtIn: tr('دين داخل', 'Incoming debt'),
};

Map<DebtDirection, String> get debtDirectionLabels => {
  DebtDirection.lent: tr('ليك', 'Owed to you'),
  DebtDirection.borrowed: tr('عليك', 'You owe'),
};

/// What a debt transaction did: lent money, repaid it, borrowed or got repaid.
String transactionTypeLabel(Transaction transaction) {
  final direction = transaction.debt?.direction;
  if (direction == null) return transactionTypeLabels[transaction.type]!;
  final out = transaction.type == TransactionType.debtOut;
  return switch (direction) {
    DebtDirection.lent => out ? tr('سلّفت', 'Lent') : tr('استلمت', 'Received'),
    DebtDirection.borrowed =>
      out ? tr('سدّدت', 'Paid') : tr('استلفت', 'Borrowed'),
  };
}

String maskedNumber(String last4) => '*** $last4';

String transactionTitle(Transaction transaction) {
  final title = transaction.title;
  if (title != null && title.isNotEmpty) return title;
  return switch (transaction.type) {
    TransactionType.transfer => tr(
      'تحويل لـ${transaction.toAccount?.name ?? ''}',
      'Transfer to ${transaction.toAccount?.name ?? ''}',
    ),
    TransactionType.adjustment => tr('تعديل الرصيد', 'Balance adjustment'),
    TransactionType.debtOut || TransactionType.debtIn =>
      '${transactionTypeLabel(transaction)} ${transaction.debt?.personName ?? ''}'
          .trim(),
    _ => transaction.category?.name ?? transactionTypeLabels[transaction.type]!,
  };
}
