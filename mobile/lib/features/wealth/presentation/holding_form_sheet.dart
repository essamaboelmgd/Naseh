import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../goals/presentation/goal_style.dart' show monthYear;
import '../../record/presentation/record_fields.dart';
import '../application/holding_form.dart';
import 'form_sheet.dart';
import 'limit_sheet.dart';
import 'trade_account_field.dart';
import 'wealth_style.dart';

const _payoutLabels = {
  PayoutFrequency.monthly: 'كل شهر',
  PayoutFrequency.quarterly: 'كل 3 شهور',
  PayoutFrequency.semiAnnual: 'كل 6 شهور',
  PayoutFrequency.annual: 'كل سنة',
  PayoutFrequency.atMaturity: 'في الآخر',
};

/// Opens the form to add an asset of [kind], or to edit [editing]. Hitting the
/// plan's limit closes it and offers the plans instead.
Future<Holding?> showHoldingFormSheet(
  BuildContext context, {
  HoldingKind? kind,
  Holding? editing,
}) async {
  final result = await showFormSheet<Object>(
    context,
    (_) => HoldingFormSheet(kind: kind ?? editing!.kind, editing: editing),
  );
  if (result is PlanLimitReached && context.mounted) {
    await showHoldingsLimitSheet(context);
    return null;
  }
  return result is Holding ? result : null;
}

/// Tells the opener the plan has no room left for another asset.
class PlanLimitReached {
  const PlanLimitReached();
}

class HoldingFormSheet extends ConsumerStatefulWidget {
  const HoldingFormSheet({super.key, required this.kind, this.editing});

  final HoldingKind kind;
  final Holding? editing;

  @override
  ConsumerState<HoldingFormSheet> createState() => _HoldingFormSheetState();
}

class _HoldingFormSheetState extends ConsumerState<HoldingFormSheet> {
  late HoldingForm _form;
  final _name = TextEditingController();
  final _symbol = TextEditingController();
  final _quantity = TextEditingController();
  final _cost = TextEditingController();
  final _note = TextEditingController();
  final _principal = TextEditingController();
  final _rate = TextEditingController();
  final _manualValue = TextEditingController();

  HoldingErrors _errors = const {};
  String? _serverError;
  String? _accountId;
  bool _saving = false;

  bool get _editing => widget.editing != null;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    _form = editing == null
        ? HoldingForm(kind: widget.kind)
        : HoldingForm.editing(editing);
    _name.text = _form.name;
    _symbol.text = _form.symbol;
    _quantity.text = _form.quantity;
    _note.text = _form.note;
    _principal.text = _form.principal;
    _rate.text = _form.rate;
    _manualValue.text = _form.manualValue;
  }

  @override
  void dispose() {
    for (final controller in [
      _name,
      _symbol,
      _quantity,
      _cost,
      _note,
      _principal,
      _rate,
      _manualValue,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  HoldingForm _snapshot() => _form.copyWith(
    name: _name.text,
    symbol: _symbol.text,
    quantity: _quantity.text,
    cost: _cost.text,
    note: _note.text,
    principal: _principal.text,
    rate: _rate.text,
    manualValue: _manualValue.text,
  );

  void _update(HoldingForm Function(HoldingForm form) change) =>
      setState(() => _form = change(_snapshot()));

  Future<void> _pickDate({required bool start}) async {
    final today = DateUtils.dateOnly(DateTime.now());
    final current = start ? _form.startDate : _form.endDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? today,
      firstDate: DateTime(today.year - 20),
      lastDate: DateTime(today.year + 21),
      locale: const Locale('ar', 'EG'),
    );
    if (picked == null || !mounted) return;
    _update(
      (form) => start
          ? form.copyWith(startDate: picked)
          : form.copyWith(endDate: picked),
    );
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateHolding(form, editing: _editing);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      final actions = ref.read(wealthActionsProvider);
      final editing = widget.editing;
      final saved = editing == null
          ? await actions.createHolding({
              ...toHoldingBody(form),
              if (_accountId != null) 'accountId': _accountId,
            })
          : await actions.updateHolding(editing.id, toHoldingUpdate(form));
      navigator.pop(saved);
    } on ApiException catch (error) {
      if (error.isPlanLimit && error.details['limit'] == 'holdings') {
        navigator.pop(const PlanLimitReached());
      } else if (error.isPlanLimit) {
        navigator.pop();
        showErrorSnack(messenger, router, error);
      } else if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final kind = _form.kind;
    return FormSheet(
      title: _editing ? 'تعديل الأصل' : 'أصل جديد · ${holdingKindLabels[kind]}',
      submitLabel: _editing ? 'احفظ' : 'ضيف الأصل',
      saving: _saving,
      error: _serverError,
      onSubmit: _submit,
      children: [
        ..._fields(kind),
        if (!_editing &&
            (kind == HoldingKind.gold ||
                kind == HoldingKind.stock ||
                kind == HoldingKind.crypto)) ...[
          _gap(),
          TradeAccountField(
            buying: true,
            accountId: _accountId,
            onChanged: (id) => setState(() => _accountId = id),
          ),
        ],
        const SizedBox(height: 16),
        LabeledField(
          label: 'ملاحظة (اختياري)',
          controller: _note,
          maxLength: 200,
        ),
      ],
    );
  }

  List<Widget> _fields(HoldingKind kind) => switch (kind) {
    HoldingKind.gold => _goldFields(),
    HoldingKind.stock || HoldingKind.crypto => _symbolFields(kind),
    HoldingKind.certificate => _certificateFields(),
    HoldingKind.realEstate ||
    HoldingKind.other ||
    HoldingKind.fund => _manualFields(),
  };

  Widget _gap() => const SizedBox(height: 16);

  List<Widget> _goldFields() => [
    if (!_editing) ...[
      ChoiceRow(
        label: 'شكل الدهب',
        children: [
          NasehChip(
            label: 'جرامات',
            selected: !_form.pound,
            onTap: () => _update((form) => form.copyWith(pound: false)),
          ),
          NasehChip(
            label: 'جنيه دهب',
            selected: _form.pound,
            onTap: () => _update((form) => form.copyWith(pound: true)),
          ),
        ],
      ),
      _gap(),
      if (!_form.pound) ...[
        ChoiceRow(
          label: 'العيار',
          children: [
            for (final karat in goldKarats)
              NasehChip(
                label: karatName(karat),
                selected: _form.karat == karat,
                onTap: () => _update((form) => form.copyWith(karat: karat)),
              ),
          ],
        ),
        _gap(),
      ],
    ],
    _quantityField(suffix: _form.pound ? 'جنيه' : 'جرام'),
    _gap(),
    ..._costFields(),
  ];

  List<Widget> _symbolFields(HoldingKind kind) {
    final stock = kind == HoldingKind.stock;
    final quotes = _editing
        ? const <PriceQuote>[]
        : ref
                  .watch(
                    priceQuotesProvider(
                      stock ? PriceKind.stock : PriceKind.crypto,
                    ),
                  )
                  .value ??
              const <PriceQuote>[];
    return [
      if (quotes.isNotEmpty) ...[
        ChoiceRow(
          label: 'اختار من الأسعار المتاحة',
          children: [
            for (final quote in quotes)
              NasehChip(
                label: quote.symbol,
                selected: normalizedSymbol(_symbol.text) == quote.symbol,
                onTap: () {
                  _symbol.text = quote.symbol;
                  if (quote.name != null && _name.text.trim().isEmpty) {
                    _name.text = quote.name!;
                  }
                  setState(() {});
                },
              ),
          ],
        ),
        _gap(),
      ],
      LabeledField(
        label: stock ? 'رمز السهم' : 'رمز العملة',
        controller: _symbol,
        hint: stock ? 'COMI' : 'BTC',
        maxLength: 12,
        error: _errors[HoldingField.symbol],
      ),
      _gap(),
      LabeledField(
        label: 'الاسم (اختياري)',
        controller: _name,
        hint: stock ? 'البنك التجاري الدولي' : 'Bitcoin',
        maxLength: 60,
      ),
      _gap(),
      _quantityField(suffix: stock ? 'سهم' : null),
      _gap(),
      ..._costFields(),
    ];
  }

  Widget _quantityField({String? suffix}) => LabeledField(
    label: _editing ? 'الكمية دلوقتي' : 'الكمية',
    controller: _quantity,
    number: true,
    hint: '0',
    suffix: suffix,
    helper: _editing ? 'تصحيح للكمية من غير ما يتسجل شراء أو بيع.' : null,
    error: _errors[HoldingField.quantity],
  );

  List<Widget> _costFields() => [
    LocalizedFieldLabel(
      _form.costMode == CostMode.total
          ? 'إجمالي اللي دفعته'
          : 'سعر الوحدة اللي اشتريت بيه',
    ),
    NasehSegments<CostMode>(
      options: const {
        CostMode.perUnit: 'سعر الوحدة',
        CostMode.total: 'الإجمالي',
      },
      selected: _form.costMode,
      onSelected: (mode) => _update((form) => form.copyWith(costMode: mode)),
    ),
    const SizedBox(height: 8),
    TextField(
      controller: _cost,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: InputDecoration(
        hintText: '0',
        suffixText: 'ج.م',
        helperText: _editing ? 'سيبه فاضي لو مش عايز تغيّر التكلفة.' : null,
        errorText: _errors[HoldingField.cost],
      ),
    ),
  ];

  List<Widget> _certificateFields() => [
    LabeledField(
      label: 'اسم الشهادة',
      controller: _name,
      hint: 'شهادة الأهلي 27%',
      maxLength: 60,
      error: _errors[HoldingField.name],
    ),
    _gap(),
    LabeledField(
      label: 'مبلغ الشهادة',
      controller: _principal,
      number: true,
      hint: '0',
      suffix: 'ج.م',
      error: _errors[HoldingField.principal],
    ),
    _gap(),
    LabeledField(
      label: 'العائد السنوي',
      controller: _rate,
      number: true,
      hint: '27',
      suffix: '%',
      error: _errors[HoldingField.rate],
    ),
    _gap(),
    DateField(
      label: 'بتبدأ إمتى',
      text: _form.startDate == null ? null : formatFullDate(_form.startDate!),
      onPick: () => _pickDate(start: true),
    ),
    _gap(),
    DateField(
      label: 'بتستحق إمتى',
      text: _form.endDate == null ? null : formatFullDate(_form.endDate!),
      onPick: () => _pickDate(start: false),
      error: _errors[HoldingField.dates],
    ),
    _gap(),
    const LocalizedFieldLabel('العائد بيتصرف'),
    NasehDropdown<PayoutFrequency>(
      value: _form.payout,
      items: [
        for (final entry in _payoutLabels.entries)
          DropdownMenuItem(value: entry.key, child: Text(entry.value)),
      ],
      onChanged: (value) {
        if (value != null) _update((form) => form.copyWith(payout: value));
      },
    ),
  ];

  List<Widget> _manualFields() => [
    LabeledField(
      label: 'الاسم',
      controller: _name,
      hint: kindHint(_form.kind),
      maxLength: 60,
      error: _errors[HoldingField.name],
    ),
    _gap(),
    LabeledField(
      label: 'قيمته دلوقتي',
      controller: _manualValue,
      number: true,
      hint: '0',
      suffix: 'ج.م',
      helper: 'بتعدّلها بنفسك لما سعره يتغير.',
      error: _errors[HoldingField.manualValue],
    ),
    _gap(),
    LabeledField(
      label: 'اشتريته بكام (اختياري)',
      controller: _cost,
      number: true,
      hint: '0',
      suffix: 'ج.م',
      error: _errors[HoldingField.cost],
    ),
  ];
}

String kindHint(HoldingKind kind) => kind == HoldingKind.realEstate
    ? 'شقة التجمع'
    : kind == HoldingKind.fund
    ? 'اسم صندوق الاستثمار'
    : 'عربية';

/// "15 مارس 2027", or the month alone when there is no room.
String formatFullDate(DateTime date) => '${date.day} ${monthYear(date)}';
