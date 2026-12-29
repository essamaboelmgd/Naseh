import '../../finance/presentation/localized_field_label.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_models.dart';
import '../../../core/localization/app_language.dart';

Future<void> showRefundSheet(BuildContext context, Transaction transaction) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _RefundSheet(transaction: transaction),
    );

class _RefundSheet extends ConsumerStatefulWidget {
  const _RefundSheet({required this.transaction});

  final Transaction transaction;

  @override
  ConsumerState<_RefundSheet> createState() => _RefundSheetState();
}

class _RefundSheetState extends ConsumerState<_RefundSheet> {
  final _amount = TextEditingController();
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final remaining = widget.transaction.refundable;
    final text = _amount.text.trim();
    final amount = text.isEmpty ? null : parsePiastres(text);
    if (text.isNotEmpty && (amount == null || amount > remaining)) {
      setState(
        () => _error = amount == null
            ? tr('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.')
            : tr(
                'المبلغ أكبر من اللي فاضل يترجع.',
                'The amount is more than the remaining refundable balance.',
              ),
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(financeActionsProvider)
          .refund(widget.transaction.id, amount: amount);
      if (mounted) Navigator.pop(context);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final transaction = widget.transaction;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        24,
        0,
        24,
        24 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(
            title: 'استرجاع',
            padding: const EdgeInsets.only(bottom: 16),
            onClose: () => Navigator.pop(context),
          ),
          const LocalizedFieldLabel('المبلغ اللي رجع'),
          TextField(
            controller: _amount,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(
              hintText: formatAmount(transaction.refundable),
              helperText: nasehTranslate(
                context,
                'سيبه فاضي لو المبلغ كله رجع.',
              ),
              suffixText: currencyLabel(transaction.currency),
            ),
          ),
          ErrorText(_error),
          const SizedBox(height: 20),
          SubmitButton(
            label: 'سجّل الاسترجاع',
            loading: _saving,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
