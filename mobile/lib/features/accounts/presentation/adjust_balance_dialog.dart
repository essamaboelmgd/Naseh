import '../../finance/presentation/localized_field_label.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_models.dart';

Future<void> showAdjustBalanceDialog(BuildContext context, Account account) =>
    showDialog<void>(
      context: context,
      builder: (_) => _AdjustBalanceDialog(account: account),
    );

class _AdjustBalanceDialog extends ConsumerStatefulWidget {
  const _AdjustBalanceDialog({required this.account});

  final Account account;

  @override
  ConsumerState<_AdjustBalanceDialog> createState() =>
      _AdjustBalanceDialogState();
}

class _AdjustBalanceDialogState extends ConsumerState<_AdjustBalanceDialog> {
  late final _balance = TextEditingController(
    text: toInputText(widget.account.balance),
  );
  String? _error;
  bool _saving = false;

  @override
  void dispose() {
    _balance.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final balance = parseSignedPiastres(_balance.text);
    if (balance == null) {
      setState(() => _error = tr('اكتب رقم صحيح.', 'Enter a valid number.'));
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(financeActionsProvider)
          .adjustBalance(widget.account.id, balance);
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
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: double.infinity,
              child: NasehText(
                'عدّل الرصيد',
                textAlign: TextAlign.center,
                style: NasehType.h2,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              tr(
                'اكتب الرصيد الحقيقي اللي في ${widget.account.name} دلوقتي. '
                    'الفرق هيتسجل كتعديل، ومش هيتحسب صرف ولا دخل.',
                'Enter the actual balance in ${widget.account.name} now. '
                    'The difference will be recorded as an adjustment, not income or spending.',
              ),
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            const SizedBox(height: 16),
            const LocalizedFieldLabel('الرصيد الحقيقي'),
            TextField(
              controller: _balance,
              autofocus: true,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
                signed: true,
              ),
              decoration: InputDecoration(
                errorText: _error,
                suffixText: currencyLabel(widget.account.currency),
              ),
            ),
            const SizedBox(height: 20),
            Row(
              spacing: 10,
              children: [
                Expanded(
                  child: NasehButton(
                    label: 'احفظ الرصيد',
                    size: NasehButtonSize.medium,
                    loading: _saving,
                    onPressed: _save,
                  ),
                ),
                Expanded(
                  child: NasehButton(
                    label: 'إلغاء',
                    size: NasehButtonSize.medium,
                    variant: NasehButtonVariant.secondary,
                    onPressed: _saving ? null : () => Navigator.pop(context),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
