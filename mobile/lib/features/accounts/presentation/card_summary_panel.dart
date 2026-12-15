import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../recurring/application/due_label.dart';
import '../../record/application/record_form.dart';
import '../../record/presentation/record_sheet.dart';

final _day = DateFormat('d MMMM', 'ar_EG');
const _nearUtilization = 50;
const _highUtilization = 80;

Color utilizationColor(int percent) {
  if (percent >= _highUtilization) return NasehColors.danger500;
  if (percent >= _nearUtilization) return NasehColors.warning500;
  return NasehColors.brand500;
}

/// What a credit card owes, what is left on it, and when to pay.
class CardSummaryPanel extends ConsumerWidget {
  const CardSummaryPanel({super.key, required this.account});

  final Account account;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(cardSummaryProvider(account.id));
    final summary = async.value;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: summary == null
            ? AsyncBody(
                error: async.hasError ? errorMessage(async.error!) : null,
                onRetry: () => ref.invalidate(cardSummaryProvider(account.id)),
              )
            : _Panel(account: account, summary: summary),
      ),
    );
  }
}

class _Panel extends StatelessWidget {
  const _Panel({required this.account, required this.summary});

  final Account account;
  final CardSummary summary;

  @override
  Widget build(BuildContext context) {
    final percent = summary.utilizationPercent;
    final dueDate = summary.dueDate;
    final statementDate = summary.statementDate;
    final daysUntilDue = summary.daysUntilDue;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('الكارت', style: NasehTextStyles.h3),
        const SizedBox(height: 12),
        Text(
          'عليك',
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
        MoneyText(
          summary.owed,
          currency: account.currency,
          style: NasehTextStyles.numberL,
        ),
        if (percent != null && summary.available != null) ...[
          const SizedBox(height: 12),
          ShareBar(share: percent.toDouble(), color: utilizationColor(percent)),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Text(
                  'المتاح ${formatMoney(summary.available!, currency: account.currency)}',
                  style: NasehTextStyles.captionMedium,
                ),
              ),
              Text(
                'استخدمت ${formatPercent(percent)}',
                style: NasehTextStyles.caption.copyWith(
                  color: utilizationColor(percent),
                ),
              ),
            ],
          ),
        ],
        const SizedBox(height: 16),
        if (statementDate != null)
          _Row(label: 'كشف الحساب', value: _day.format(statementDate)),
        if (dueDate != null)
          _Row(
            label: 'ميعاد السداد',
            value:
                '${_day.format(dueDate)}'
                '${daysUntilDue == null ? '' : ' · ${dueLabel(daysUntilDue)}'}',
            color: daysUntilDue != null && daysUntilDue < 0
                ? NasehColors.danger500
                : null,
          ),
        if (statementDate == null && dueDate == null)
          Text(
            'ضيف يوم الكشف ويوم السداد من تعديل البيانات عشان نفكّرك.',
            style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
          ),
        _Row(
          label: 'الحد الأدنى للسداد',
          value: formatMoney(
            summary.minimumPayment,
            currency: account.currency,
          ),
        ),
        if (!account.archived && summary.owed > 0) ...[
          const SizedBox(height: 16),
          NasehButton(
            label: 'ادفع الكارت',
            variant: NasehButtonVariant.brand,
            icon: Lucide.card,
            onPressed: () => showRecordSheet(
              context,
              type: RecordType.transfer,
              toAccountId: account.id,
              amount: summary.owed,
            ),
          ),
        ],
      ],
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.label, required this.value, this.color});

  final String label;
  final String value;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Text(
            label,
            style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: NasehTextStyles.bodyStrong.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}
