import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/data/wealth_models.dart';
import '../application/holding_form.dart';
import 'trade_account_field.dart';
import '../../../core/localization/app_language.dart';

Future<void> showDistributionDialog(
  BuildContext context,
  Holding holding, {
  HoldingDistribution? editing,
  bool redeem = false,
  bool voided = false,
}) => showDialog<void>(
  context: context,
  builder: (_) => _DistributionDialog(
    holding: holding,
    editing: editing,
    redeem: redeem,
    voided: voided,
  ),
);

class _DistributionDialog extends ConsumerStatefulWidget {
  const _DistributionDialog({
    required this.holding,
    this.editing,
    required this.redeem,
    required this.voided,
  });
  final Holding holding;
  final HoldingDistribution? editing;
  final bool redeem;
  final bool voided;

  @override
  ConsumerState<_DistributionDialog> createState() =>
      _DistributionDialogState();
}

class _DistributionDialogState extends ConsumerState<_DistributionDialog> {
  late final _amount = TextEditingController(
    text: widget.editing == null ? '' : toInputText(widget.editing!.amount),
  );
  final _value = TextEditingController();
  late String? _accountId = widget.editing?.accountId;
  late bool _reinvested = widget.editing?.reinvested ?? false;
  bool _busy = false;
  String? _error;
  bool get _fund => widget.holding.kind == HoldingKind.fund;

  @override
  void dispose() {
    _amount.dispose();
    _value.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final amount = widget.redeem
        ? parseCost(_amount.text)
        : parsePiastres(_amount.text);
    final value = _fund ? parseCost(_value.text) : null;
    if ((!widget.voided && amount == null) || (_fund && value == null)) {
      setState(
        () => _error = tr(
          'راجع المبلغ والقيمة الحالية.',
          'Check the amount and current value.',
        ),
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final actions = ref.read(wealthActionsProvider);
      if (widget.redeem) {
        await actions.redeem(widget.holding.id, {
          'amount': amount,
          if (_accountId != null) 'accountId': _accountId,
        });
      } else {
        await actions.distribution(
          widget.holding.id,
          {
            if (!widget.voided) ...{
              'amount': amount,
              'disposition': _reinvested ? 'REINVESTED' : 'CASH',
              if (!_reinvested && _accountId != null) 'accountId': _accountId,
            },
            'manualValue': ?value,
          },
          yieldId: widget.editing?.id,
          voided: widget.voided,
        );
      }
      if (mounted) Navigator.pop(context);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: NasehText(
      widget.redeem
          ? tr('استرداد أصل الشهادة', 'Redeem certificate principal')
          : widget.voided
          ? tr('إلغاء العائد', 'Void distribution')
          : widget.editing != null
          ? tr('تعديل العائد', 'Correct distribution')
          : tr('تسجيل عائد فعلي', 'Record actual distribution'),
    ),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!widget.voided) ...[
            if (_fund && !widget.redeem)
              SwitchRow(
                title: 'إعادة الاستثمار',
                value: _reinvested,
                onChanged: _busy
                    ? null
                    : (value) => setState(() => _reinvested = value),
              ),
            TextField(
              controller: _amount,
              enabled: !_busy,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                labelText: nasehTranslate(
                  context,
                  widget.redeem
                      ? tr('أصل المبلغ المسترد', 'Returned principal')
                      : tr('العائد الفعلي', 'Actual distribution'),
                ),
              ),
            ),
            if (!_reinvested)
              TradeAccountField(
                buying: false,
                accountId: _accountId,
                onChanged: (id) => setState(() => _accountId = id),
              ),
          ],
          if (_fund)
            TextField(
              controller: _value,
              enabled: !_busy,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                labelText: nasehTranslate(
                  context,
                  'قيمة الصندوق الحالية المؤكدة',
                ),
              ),
            ),
          ErrorText(_error),
        ],
      ),
    ),
    actions: [
      TextButton(
        onPressed: _busy ? null : () => Navigator.pop(context),
        child: const NasehText('إلغاء'),
      ),
      NasehButton(
        label: 'تأكيد',
        expand: false,
        loading: _busy,
        onPressed: _submit,
      ),
    ],
  );
}
