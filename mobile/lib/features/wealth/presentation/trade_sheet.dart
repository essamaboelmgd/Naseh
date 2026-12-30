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
import '../../finance/presentation/correction_parts.dart';
import '../../record/presentation/record_fields.dart';
import '../application/holding_form.dart';
import '../application/trade_changes.dart';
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

/// Records buying more of, or selling some of, a gold, stock or crypto holding,
/// or corrects [editing].
Future<void> showTradeSheet(
  BuildContext context,
  Holding holding,
  TradeType type, {
  Trade? editing,
}) => showFormSheet<void>(
  context,
  (_) => TradeSheet(holding: holding, type: type, editing: editing),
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
  const TradeSheet({
    super.key,
    required this.holding,
    required this.type,
    this.editing,
    this.clock = DateTime.now,
  });

  /// The recorded trade being corrected; null when adding one.
  final Trade? editing;
  final DateTime Function() clock;

  final Holding holding;
  final TradeType type;

  @override
  ConsumerState<TradeSheet> createState() => _TradeSheetState();
}

class _TradeSheetState extends ConsumerState<TradeSheet> {
  late TradeForm _form = TradeForm(holding: widget.holding, type: widget.type);
  late DateTime _date = widget.editing?.occurredAt.toLocal() ?? widget.clock();
  final _quantity = TextEditingController();
  final _amount = TextEditingController();
  TradeErrors _errors = const {};
  String? _serverError;
  String? _accountId;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    if (editing == null) return;
    _quantity.text = plainQuantity(editing.quantity);
    _amount.text = toInputText(editing.amount);
    _accountId = editing.accountId;
  }

  void _setMode(CostMode mode) {
    final editing = widget.editing;
    if (editing != null && mode != _form.amountMode) {
      String recorded(CostMode of) => toInputText(
        of == CostMode.total ? editing.amount : editing.unitPrice,
      );
      // What the user typed stays; only an untouched box is converted.
      if (_amount.text == recorded(_form.amountMode)) {
        _amount.text = recorded(mode);
      }
    }
    setState(() => _form = _snapshot().copyWith(amountMode: mode));
  }

  Future<void> _pickDate() async {
    final today = DateUtils.dateOnly(widget.clock());
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(today.year - 20),
      lastDate: today,
    );
    if (picked == null || !mounted) return;
    setState(
      () => _date = movedDate(
        widget.editing!.occurredAt.toLocal(),
        picked,
        widget.clock(),
      ),
    );
  }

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
    final errors = validateTrade(
      form,
      allowNothing: widget.editing?.amount == 0,
    );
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
      final actions = ref.read(wealthActionsProvider);
      final editing = widget.editing;
      if (editing != null) {
        final changes = tradeChanges(
          TradeForm(
            holding: form.holding,
            type: form.type,
            quantity: form.quantity,
            amount: form.amount,
            amountMode: form.amountMode,
            accountId: _accountId,
          ),
          editing,
          date: _date,
        );
        if (changes.isNotEmpty) {
          await actions.updateTrade(widget.holding.id, editing.id, changes);
        }
        navigator.pop();
        return;
      }
      await actions.trade(widget.holding.id, widget.type, {
        ...toTradeBody(form),
        if (_accountId != null) 'accountId': _accountId,
      });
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
          _serverError = correctionMessage(error);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final buy = widget.type == TradeType.buy;
    final holding = widget.holding;
    final held = holding.quantity;
    final editing = widget.editing != null;
    return FormSheet(
      title: editing
          ? '${buy ? tr('تعديل شراء', 'Edit purchase of') : tr('تعديل بيع', 'Edit sale of')} ${holdingTitle(holding)}'
          : '${buy ? tr('شراء', 'Buy') : tr('بيع', 'Sell')} ${holdingTitle(holding)}',
      subtitle: !editing && !buy && held != null
          ? tr(
              'معاك ${plainQuantity(held)} ${_unitOf(holding)}',
              'You have ${plainQuantity(held)} ${_unitOf(holding)}',
            )
          : null,
      submitLabel: editing
          ? tr('احفظ التعديل', 'Save changes')
          : buy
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
          onSelected: _setMode,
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
        if (editing) ...[
          const SizedBox(height: 16),
          DateField(
            label: 'التاريخ',
            text: formatPattern('EEEE d MMMM y', _date),
            onPick: _pickDate,
          ),
          const OfflineEditNote(),
        ],
      ],
    );
  }
}
