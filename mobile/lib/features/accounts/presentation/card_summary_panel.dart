import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/application/record_form.dart';
import '../../record/presentation/record_sheet.dart';

const _cardHighlight = Color(0xFF1F2937);

/// The dark credit card with what is used, the limit and how full it is, and
/// the date it has to be paid by.
class CardSummaryPanel extends ConsumerWidget {
  const CardSummaryPanel({super.key, required this.account});

  final Account account;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(cardSummaryProvider(account.id));
    final summary = async.value;
    if (summary == null) {
      return AsyncBody(
        error: async.hasError ? errorMessage(async.error!) : null,
        onRetry: () => ref.invalidate(cardSummaryProvider(account.id)),
      );
    }
    return Column(
      spacing: 14,
      children: [
        _CardFace(account: account, summary: summary),
        _DuePanel(account: account, summary: summary),
      ],
    );
  }
}

class _CardFace extends StatelessWidget {
  const _CardFace({required this.account, required this.summary});

  final Account account;
  final CardSummary summary;

  @override
  Widget build(BuildContext context) {
    final last4 = account.last4;
    final limit = summary.creditLimit;
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).onDeep,
    );
    final value = NasehType.h3.copyWith(color: Colors.white);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: LinearGradient(
          begin: const Alignment(-0.57, -1.6),
          end: const Alignment(0.57, 1.6),
          colors: [_cardHighlight, NasehPalette.of(context).deep],
          stops: const [0, 0.714],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 18,
        children: [
          Row(
            spacing: 8,
            children: [
              const LucideIcon(Lucide.card, size: 22, color: Colors.white),
              Expanded(
                child: Text(
                  account.name,
                  style: NasehType.bodyStrong.copyWith(color: Colors.white),
                ),
              ),
            ],
          ),
          if (last4 != null)
            Text(
              '••••  ••••  ••••  $last4',
              textDirection: TextDirection.ltr,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w500,
                letterSpacing: 1.08,
                color: Colors.white,
              ),
            ),
          Row(
            children: [
              Expanded(
                child: _Figure(
                  label: 'مستخدم',
                  value: formatMoney(summary.owed, currency: account.currency),
                  labelStyle: muted,
                  valueStyle: value,
                ),
              ),
              if (limit != null)
                _Figure(
                  label: 'من حد',
                  value: formatMoney(limit, currency: account.currency),
                  labelStyle: muted,
                  valueStyle: value,
                  end: true,
                ),
            ],
          ),
          if (summary.utilizationPercent != null)
            ShareBar(
              share: summary.utilizationPercent!.toDouble(),
              color: NasehColors.brand400,
              track: const Color(0x26FFFFFF),
              height: 6,
            ),
        ],
      ),
    );
  }
}

class _Figure extends StatelessWidget {
  const _Figure({
    required this.label,
    required this.value,
    required this.labelStyle,
    required this.valueStyle,
    this.end = false,
  });

  final String label;
  final String value;
  final TextStyle labelStyle;
  final TextStyle valueStyle;
  final bool end;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: end
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      spacing: 2,
      children: [
        NasehText(label, style: labelStyle),
        Text(value, style: valueStyle),
      ],
    );
  }
}

class _DuePanel extends StatelessWidget {
  const _DuePanel({required this.account, required this.summary});

  final Account account;
  final CardSummary summary;

  @override
  Widget build(BuildContext context) {
    final dueDate = summary.dueDate;
    final canPay = !account.archived && summary.owed > 0;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.warning50),
        borderRadius: BorderRadius.circular(NasehShape.card),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 8,
            children: [
              const LucideIcon(Lucide.calendar, size: 20),
              Expanded(
                child: Text(
                  dueDate == null
                      ? tr(
                          'ضيف يوم السداد من تعديل البيانات عشان نفكّرك.',
                          'Add a payment day in Edit details so we can remind you.',
                        )
                      : tr(
                          'آخر ميعاد للسداد: ${formatPattern('d MMMM', dueDate)}',
                          'Payment due: ${formatPattern('d MMMM', dueDate)}',
                        ),
                  style: NasehType.bodyStrong,
                ),
              ),
            ],
          ),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: Text(
                  '${tr('الحد الأدنى', 'Minimum')} '
                  '${formatMoney(summary.minimumPayment, currency: account.currency)}',
                  style: NasehType.caption,
                ),
              ),
              if (canPay)
                NasehButton(
                  label: 'سدّد',
                  size: NasehButtonSize.small,
                  expand: false,
                  onPressed: () => showRecordSheet(
                    context,
                    type: RecordType.transfer,
                    toAccountId: account.id,
                    amount: summary.owed,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
