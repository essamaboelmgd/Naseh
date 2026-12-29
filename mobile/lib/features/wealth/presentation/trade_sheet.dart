import '../../../core/format/money.dart';
import '../../finance/presentation/localized_field_label.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/data/wealth_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/holding_form.dart';
import 'form_sheet.dart';
import 'trade_account_field.dart';
import 'wealth_style.dart';
import 'wealth_widgets.dart';
import '../../../core/localization/app_language.dart';

String _unitOf(Holding holding) => switch (holding.kind) {
  HoldingKind.gold =>
    holding.isPound ? tr('جنيه', 'gold pounds') : tr('جرام', 'g'),
  HoldingKind.stock => tr('سهم', 'shares'),
  _ => holding.symbol ?? '',
};

/// Records buying more of, or selling some of, a gold, stock or crypto holding.
Future<void> showTradeSheet(
  BuildContext context,
  Holding holding,
  TradeType type,
) => showFormSheet<void>(
  context,
  (_) => TradeSheet(holding: holding, type: type),
);

/// Asks which of [holdings] to sell from when there are several.
Future<Holding?> pickHolding(
  BuildContext context,
  List<Holding> holdings, {
  required String title,
}) => showModalBottomSheet<Holding>(
  context: context,
  useRootNavigator: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (sheetContext) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      SheetHeader(title: title, onClose: () => Navigator.pop(sheetContext)),
      Flexible(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
          children: [
            RowsPanel(
              children: [
                for (final holding in holdings)
                  HoldingRow(
                    holding: holding,
                    onTap: () => Navigator.pop(sheetContext, holding),
                  ),
              ],
            ),
          ],
        ),
      ),
    ],
  ),
);

class TradeSheet extends ConsumerStatefulWidget {
  const TradeSheet({super.key, required this.holding, required this.type});

  final Holding holding;
  final TradeType type;

  @override
  ConsumerState<TradeSheet> createState() => _TradeSheetState();
}

class _TradeSheetState extends ConsumerState<TradeSheet> {
  late TradeForm _form = TradeForm(holding: widget.holding, type: widget.type);
  final _quantity = TextEditingController();
  final _amount = TextEditingController();
  TradeErrors _errors = const {};
  String? _serverError;
  String? _accountId;
  bool _saving = false;

  @override
  void dispose() {
    _quantity.dispose();
    _amount.dispose();
    super.dispose();
  }

  TradeForm _snapshot() =>
      _form.copyWith(quantity: _quantity.text, amount: _amount.text);

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateTrade(form);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(wealthActionsProvider).trade(
        widget.holding.id,
        widget.type,
        {...toTradeBody(form), if (_accountId != null) 'accountId': _accountId},
      );
      navigator.pop();
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            widget.type == TradeType.buy
                ? tr('اتسجل الشراء', 'Purchase recorded')
                : tr('اتسجل البيع', 'Sale recorded'),
          ),
        ),
      );
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final buy = widget.type == TradeType.buy;
    final holding = widget.holding;
    final held = holding.quantity;
    return FormSheet(
      title:
          '${buy ? tr('شراء', 'Buy') : tr('بيع', 'Sell')} ${holdingTitle(holding)}',
      subtitle: !buy && held != null
          ? tr(
              'معاك ${plainQuantity(held)} ${_unitOf(holding)}',
              'You have ${plainQuantity(held)} ${_unitOf(holding)}',
            )
          : null,
      submitLabel: buy
          ? tr('سجّل الشراء', 'Record purchase')
          : tr('سجّل البيع', 'Record sale'),
      saving: _saving,
      error: _serverError,
      fullHeight: false,
      onSubmit: _submit,
      children: [
        LabeledField(
          label: 'الكمية',
          controller: _quantity,
          number: true,
          hint: '0',
          suffix: _unitOf(holding),
          error: _errors[TradeField.quantity],
        ),
        const SizedBox(height: 16),
        LocalizedFieldLabel(
          buy
              ? tr('دفعت كام', 'Amount paid')
              : tr('استلمت كام', 'Amount received'),
        ),
        NasehSegments<CostMode>(
          options: const {
            CostMode.total: 'الإجمالي',
            CostMode.perUnit: 'سعر الوحدة',
          },
          selected: _form.amountMode,
          onSelected: (mode) =>
              setState(() => _form = _snapshot().copyWith(amountMode: mode)),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _amount,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(
            hintText: '0',
            suffixText: currencyLabel('EGP'),
            errorText: _errors[TradeField.amount],
          ),
        ),
        const SizedBox(height: 12),
        TradeAccountField(
          buying: buy,
          accountId: _accountId,
          onChanged: (id) => setState(() => _accountId = id),
        ),
        const SizedBox(height: 8),
        NasehText(
          'لو اخترت حساب بالجنيه، رصيده هيتغير تلقائيًا.',
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
      ],
    );
  }
}
