import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../data/debt_models.dart';
import '../data/finance_models.dart';

const _categoryIcons = {
  'food': Icons.restaurant,
  'cart': Icons.shopping_cart_outlined,
  'bag': Icons.shopping_bag_outlined,
  'car': Icons.directions_car_outlined,
  'bolt': Icons.bolt,
  'home': Icons.home_outlined,
  'heart': Icons.favorite_border,
  'book': Icons.menu_book_outlined,
  'game': Icons.sports_esports_outlined,
  'phone': Icons.smartphone,
  'gift': Icons.card_giftcard,
  'repeat': Icons.repeat,
  'receipt': Icons.receipt_long_outlined,
  'dots': Icons.more_horiz,
  'bank': Icons.account_balance_outlined,
  'briefcase': Icons.work_outline,
  'chart': Icons.show_chart,
  'coffee': Icons.local_cafe_outlined,
  'plane': Icons.flight_outlined,
  'shirt': Icons.checkroom,
  'baby': Icons.child_care,
  'paw': Icons.pets,
  'tools': Icons.build_outlined,
  'sparkles': Icons.auto_awesome_outlined,
};

IconData categoryIcon(String key) => _categoryIcons[key] ?? Icons.more_horiz;

class ToneColors {
  const ToneColors(this.background, this.foreground);

  final Color background;
  final Color foreground;
}

const _tones = {
  'green': ToneColors(NasehColors.brand50, NasehColors.brand600),
  'blue': ToneColors(NasehColors.info50, NasehColors.info500),
  'orange': ToneColors(NasehColors.orange50, NasehColors.orange500),
  'amber': ToneColors(NasehColors.warning50, NasehColors.warning500),
  'pink': ToneColors(NasehColors.pink50, NasehColors.pink500),
  'violet': ToneColors(NasehColors.violet50, NasehColors.violet500),
  'teal': ToneColors(NasehColors.teal50, NasehColors.teal500),
  'red': ToneColors(NasehColors.danger50, NasehColors.danger500),
  'gray': ToneColors(NasehColors.bgSoft, NasehColors.ink600),
};

ToneColors toneColors(String tone) => _tones[tone] ?? _tones['gray']!;

IconData accountKindIcon(AccountKind kind) => switch (kind) {
  AccountKind.bank => Icons.account_balance_outlined,
  AccountKind.wallet => Icons.account_balance_wallet_outlined,
  AccountKind.cash => Icons.payments_outlined,
  AccountKind.creditCard => Icons.credit_card,
  AccountKind.savings => Icons.savings_outlined,
};

const accountKindLabels = {
  AccountKind.bank: 'حساب بنكي',
  AccountKind.wallet: 'محفظة إلكترونية',
  AccountKind.cash: 'كاش',
  AccountKind.creditCard: 'كارت ائتمان',
  AccountKind.savings: 'توفير وشهادات',
};

const accountGroupLabels = {
  AccountKind.bank: 'بنوك',
  AccountKind.wallet: 'محافظ إلكترونية',
  AccountKind.cash: 'كاش',
  AccountKind.creditCard: 'ائتمان',
  AccountKind.savings: 'توفير',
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

const transactionTypeLabels = {
  TransactionType.expense: 'مصروف',
  TransactionType.income: 'دخل',
  TransactionType.transfer: 'تحويل',
  TransactionType.refund: 'استرجاع',
  TransactionType.adjustment: 'تعديل رصيد',
  TransactionType.debtOut: 'دين طالع',
  TransactionType.debtIn: 'دين داخل',
};

const debtDirectionLabels = {
  DebtDirection.lent: 'ليك',
  DebtDirection.borrowed: 'عليك',
};

/// What a debt transaction did: lent money, repaid it, borrowed or got repaid.
String transactionTypeLabel(Transaction transaction) {
  final direction = transaction.debt?.direction;
  if (direction == null) return transactionTypeLabels[transaction.type]!;
  final out = transaction.type == TransactionType.debtOut;
  return switch (direction) {
    DebtDirection.lent => out ? 'سلّفت' : 'استلمت',
    DebtDirection.borrowed => out ? 'سدّدت' : 'استلفت',
  };
}

String maskedNumber(String last4) => '*** $last4';

String transactionTitle(Transaction transaction) {
  final title = transaction.title;
  if (title != null && title.isNotEmpty) return title;
  return switch (transaction.type) {
    TransactionType.transfer => 'تحويل لـ${transaction.toAccount?.name ?? ''}',
    TransactionType.adjustment => 'تعديل الرصيد',
    TransactionType.debtOut || TransactionType.debtIn =>
      '${transactionTypeLabel(transaction)} ${transaction.debt?.personName ?? ''}'
          .trim(),
    _ => transaction.category?.name ?? transactionTypeLabels[transaction.type]!,
  };
}
