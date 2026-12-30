import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/correction_parts.dart';
import 'trade_sheet.dart';
import 'wealth_style.dart';

class TradeRow extends ConsumerStatefulWidget {
  const TradeRow({super.key, required this.trade, required this.holding});

  final Trade trade;
  final Holding holding;

  @override
  ConsumerState<TradeRow> createState() => _TradeRowState();
}

class _TradeRowState extends ConsumerState<TradeRow> {
  /// Shown under the row: a snack bar would sit behind the sheet.
  String? _error;

  Trade get trade => widget.trade;
  Holding get holding => widget.holding;

  Future<void> _delete() async {
    final confirmed = await showNasehConfirm(
      context,
      title: trade.type == TradeType.buy
          ? tr('تمسح عملية الشراء؟', 'Delete this purchase?')
          : tr('تمسح عملية البيع؟', 'Delete this sale?'),
      message: tr(
        'الكمية ومتوسط التكلفة ورصيد الحساب المرتبط هيتحسبوا من جديد.',
        'The quantity, average cost and linked account balance will be worked out again.',
      ),
      confirmLabel: tr('امسح', 'Delete'),
    );
    if (!confirmed || !mounted) return;
    setState(() => _error = null);
    try {
      await ref.read(wealthActionsProvider).deleteTrade(holding.id, trade.id);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = correctionMessage(error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final buy = trade.type == TradeType.buy;
    final unit = holding.kind == HoldingKind.gold
        ? (holding.isPound ? tr('جنيه', 'gold pounds') : tr('جرام', 'g'))
        : holding.kind == HoldingKind.stock
        ? tr('سهم', 'shares')
        : holding.symbol ?? '';
    final realized = trade.realizedProfit;
    final name =
        '${buy ? tr('شراء', 'buy') : tr('بيع', 'sale')} ${plainQuantity(trade.quantity)} $unit · ${formatDate(trade.occurredAt)}';
    final content = Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        spacing: 12,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${buy ? tr('شراء', 'Buy') : tr('بيع', 'Sell')} ${plainQuantity(trade.quantity)} $unit',
                  style: NasehType.bodyStrong,
                ),
                Text(
                  [
                    formatDate(trade.occurredAt),
                    if (realized != null)
                      realized < 0
                          ? tr(
                              'خسارة ${formatAmount(-realized)}',
                              'Loss ${formatAmount(-realized)}',
                            )
                          : tr(
                              'ربح ${formatAmount(realized)}',
                              'Profit ${formatAmount(realized)}',
                            ),
                  ].join(' · '),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          Text(
            formatAmount(trade.amount),
            textDirection: TextDirection.ltr,
            style: NasehType.bodyStrong,
          ),
        ],
      ),
    );
    if (!trade.editable) return content;
    final row = RowWithActions(
      actions: [
        RowAction(
          icon: Lucide.edit,
          label: '${tr('عدّل', 'Edit')} $name',
          onPressed: () =>
              showTradeSheet(context, holding, trade.type, editing: trade),
        ),
        RowAction(
          icon: Lucide.trash,
          label: '${tr('امسح', 'Delete')} $name',
          onPressed: _delete,
        ),
      ],
      child: content,
    );
    if (_error == null) return row;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [row, ErrorText(_error)],
    );
  }
}
