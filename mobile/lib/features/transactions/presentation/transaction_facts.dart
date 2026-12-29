import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../../core/localization/app_language.dart';

final _date = DateFormat('EEEE d MMMM', 'ar_EG');

/// "إنستاباي *** 1937", or just the name when the account has no number.
String _accountText(AccountRef account) => account.numberLast4 == null
    ? account.name
    : '${account.name} ${maskedNumber(account.numberLast4!)}';

/// The panel of labelled rows under a transaction's amount.
class TransactionFacts extends StatelessWidget {
  const TransactionFacts({super.key, required this.transaction});

  final Transaction transaction;

  @override
  Widget build(BuildContext context) {
    final rows = _rows();
    return NasehCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      child: Column(
        children: [
          for (final (icon, label, value) in rows)
            DetailRow(icon: icon, label: label, value: value),
        ],
      ),
    );
  }

  List<(LucideIconData, String, String)> _rows() {
    final t = transaction;
    final currency = currencyLabel(t.currency);
    final category = t.category;
    final note = t.note;
    final moment = t.occurredAt.toLocal();
    final from = t.type == TransactionType.transfer
        ? tr('من', 'From')
        : tr('الحساب', 'Account');
    return [
      (Lucide.wallet, from, _accountText(t.account)),
      if (t.toAccount != null)
        (Lucide.wallet, 'إلى', _accountText(t.toAccount!)),
      if (t.debt != null) (Lucide.user, 'الشخص', t.debt!.personName),
      if (category != null)
        (categoryIcon(category.icon), 'الفئة', category.name),
      (
        Lucide.calendar,
        'التاريخ',
        '${_date.format(moment)} · ${formatTime(moment)}',
      ),
      (Lucide.tag, 'النوع', transactionTypeLabel(t)),
      if (t.fee > 0)
        (Lucide.receipt, 'الرسوم', '${formatAmount(t.fee)} $currency'),
      if (t.toAmount != null && t.toAccount != null)
        (Lucide.arrowDown, 'وصل', formatAmount(t.toAmount!)),
      if (t.refundedAmount > 0)
        (
          Lucide.undo,
          'اترجع منها',
          '${formatAmount(t.refundedAmount)} $currency',
        ),
      if (t.excludeFromStats) (Lucide.pie, 'الإحصائيات', 'مش محسوبة'),
      if (note != null && note.isNotEmpty) (Lucide.edit, 'ملاحظة', note),
    ];
  }
}
