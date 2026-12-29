import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/data/wealth_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/holding_form.dart';
import 'form_sheet.dart';
import 'wealth_style.dart';
import '../../../core/localization/app_language.dart';

/// "عيار 21" or "جنيه دهب" for a gold alert, the symbol for anything else.
String alertSymbolLabel(PriceKind kind, String symbol) {
  if (kind != PriceKind.gold) return symbol;
  return symbol == 'POUND'
      ? tr('جنيه دهب', 'Gold pound')
      : karatName(int.parse(symbol));
}

/// "نبهني لو عيار 21 نزل تحت 3,900", the line the design gives an alert.
String alertSentence(PriceAlert alert) {
  final subject = alertSymbolLabel(alert.kind, alert.symbol);
  final move = alert.direction == AlertDirection.below
      ? tr('نزل تحت', 'falls below')
      : tr('طلع فوق', 'rises above');
  return tr(
    'نبهني لو $subject $move ${formatAmount(alert.target)}',
    'Alert me if $subject $move ${formatAmount(alert.target)}',
  );
}

/// Adds a price alert, or changes [editing]. [kind] and [symbol] start a new
/// one from a screen that already knows the instrument.
Future<void> showAlertSheet(
  BuildContext context, {
  PriceAlert? editing,
  PriceKind kind = PriceKind.gold,
  String? symbol,
}) => showFormSheet<void>(
  context,
  (_) => AlertSheet(editing: editing, kind: kind, symbol: symbol),
);

class AlertSheet extends ConsumerStatefulWidget {
  const AlertSheet({
    super.key,
    this.editing,
    this.kind = PriceKind.gold,
    this.symbol,
  });

  final PriceAlert? editing;
  final PriceKind kind;
  final String? symbol;

  @override
  ConsumerState<AlertSheet> createState() => _AlertSheetState();
}

class _AlertSheetState extends ConsumerState<AlertSheet> {
  late AlertForm _form;
  final _symbol = TextEditingController();
  final _target = TextEditingController();
  AlertErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  bool get _editing => widget.editing != null;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    _form = editing == null
        ? AlertForm(
            kind: widget.kind,
            symbol:
                widget.symbol ?? (widget.kind == PriceKind.gold ? '21' : ''),
          )
        : AlertForm.editing(editing);
    _symbol.text = _form.symbol;
    _target.text = _form.target;
  }

  @override
  void dispose() {
    _symbol.dispose();
    _target.dispose();
    super.dispose();
  }

  AlertForm _snapshot() => _form.copyWith(
    symbol: _form.kind == PriceKind.gold ? _form.symbol : _symbol.text,
    target: _target.text,
  );

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateAlert(form);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;
    await _run(() {
      final actions = ref.read(wealthActionsProvider);
      final editing = widget.editing;
      return editing == null
          ? actions.createAlert(toAlertBody(form))
          : actions.updateAlert(editing.id, toAlertUpdate(form));
    });
  }

  Future<void> _delete() => _run(
    () => ref.read(wealthActionsProvider).deleteAlert(widget.editing!.id),
  );

  Future<void> _run(Future<Object?> Function() action) async {
    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      await action();
      navigator.pop();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _serverError = error.code == 'CONFLICT'
            ? '${tr('وصلت للحد الأقصى', 'You reached the limit')}: ${alertCount(error.details['limit'] as int? ?? 20)}.'
            : error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final gold = _form.kind == PriceKind.gold;
    return FormSheet(
      title: _editing
          ? tr('تعديل التنبيه', 'Edit alert')
          : tr('تنبيه سعر', 'Price alert'),
      subtitle: 'هننبهك لما السعر يوصل للرقم ده.',
      submitLabel: _editing
          ? tr('احفظ', 'Save')
          : tr('ضيف التنبيه', 'Add alert'),
      saving: _saving,
      error: _serverError,
      fullHeight: false,
      onSubmit: _submit,
      children: [
        if (gold)
          ChoiceRow(
            label: 'الدهب',
            children: [
              for (final symbol in goldAlertSymbols)
                NasehChip(
                  label: alertSymbolLabel(PriceKind.gold, symbol),
                  selected: _form.symbol == symbol,
                  onTap: _editing
                      ? () {}
                      : () => setState(
                          () => _form = _snapshot().copyWith(symbol: symbol),
                        ),
                ),
            ],
          )
        else
          LabeledField(
            label: _form.kind == PriceKind.stock
                ? tr('رمز السهم', 'Stock symbol')
                : tr('رمز العملة', 'Currency symbol'),
            controller: _symbol,
            hint: _form.kind == PriceKind.stock ? 'COMI' : 'BTC',
            maxLength: 12,
            error: _errors[AlertField.symbol],
          ),
        const SizedBox(height: 16),
        const LocalizedFieldLabel('نبهني لو السعر'),
        NasehSegments<AlertDirection>(
          options: const {
            AlertDirection.below: 'نزل تحت',
            AlertDirection.above: 'طلع فوق',
          },
          selected: _form.direction,
          onSelected: (direction) => setState(
            () => _form = _snapshot().copyWith(direction: direction),
          ),
        ),
        const SizedBox(height: 16),
        LabeledField(
          label: gold
              ? tr('سعر الجرام', 'Price per gram')
              : tr('السعر', 'Price'),
          controller: _target,
          number: true,
          hint: '0',
          suffix: 'ج.م',
          error: _errors[AlertField.target],
        ),
        if (_editing) ...[
          const SizedBox(height: 16),
          NasehButton(
            label: 'امسح التنبيه',
            variant: NasehButtonVariant.danger,
            size: NasehButtonSize.medium,
            onPressed: _saving ? null : _delete,
          ),
        ],
      ],
    );
  }
}
