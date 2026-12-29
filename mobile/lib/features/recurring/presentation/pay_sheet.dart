import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/recurring_form.dart';
import '../../../core/localization/app_language.dart';

/// Opens the sheet that pays [item] from an account. True once it was paid.
Future<bool?> showPaySheet(BuildContext context, Recurring item) =>
    showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => PaySheet(item: item),
    );

class PaySheet extends ConsumerStatefulWidget {
  const PaySheet({super.key, required this.item});

  final Recurring item;

  @override
  ConsumerState<PaySheet> createState() => _PaySheetState();
}

class _PaySheetState extends ConsumerState<PaySheet> {
  final _amount = TextEditingController();
  String _accountId = '';
  String? _amountError;
  String? _accountError;
  String? _serverError;
  bool _saving = false;
  bool _seeded = false;

  @override
  void initState() {
    super.initState();
    _amount.text = toInputText(widget.item.amount);
    _accountId = widget.item.account?.id ?? '';
  }

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  List<AccountChoice> _choices(List<AccountChoice> all) => [
    for (final choice in all)
      if (choice.currency == widget.item.currency) choice,
  ];

  Future<void> _submit() async {
    final amount = parsePiastres(_amount.text);
    setState(() {
      _amountError = amount == null
          ? tr('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.')
          : null;
      _accountError = _accountId.isEmpty
          ? tr('اختار الحساب.', 'Select an account.')
          : null;
      _serverError = null;
    });
    if (amount == null || _accountId.isEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      await ref
          .read(financeActionsProvider)
          .payRecurring(
            widget.item.id,
            toPayBody(accountId: _accountId, amount: amount),
          );
      navigator.pop(true);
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
    final accounts = ref.watch(accountsProvider);
    final loaded = accounts.value;
    final all = [
      if (loaded != null)
        for (final account in loaded.accounts)
          AccountChoice(
            id: account.id,
            name: account.name,
            currency: account.currency,
          ),
    ];
    final choices = _choices(all);
    if (!_seeded && loaded != null) {
      _seeded = true;
      if (!choices.any((c) => c.id == _accountId)) {
        _accountId = choices.firstOrNull?.id ?? '';
      }
    }

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SheetHeader(
              title: tr('ادفع ${widget.item.name}', 'Pay ${widget.item.name}'),
              padding: const EdgeInsets.only(bottom: 16),
              onClose: () => Navigator.pop(context),
            ),
            if (loaded == null)
              AsyncBody(
                error: accounts.hasError ? errorMessage(accounts.error!) : null,
                onRetry: () => ref.invalidate(accountsProvider),
              )
            else ...[
              AccountDropdown(
                label: 'من حساب',
                choices: choices,
                selectedId: _accountId,
                error: _accountError,
                onChanged: (id) => setState(() {
                  _accountId = id;
                  _accountError = null;
                }),
              ),
              const SizedBox(height: 16),
              LabeledField(
                label: 'المبلغ',
                controller: _amount,
                number: true,
                suffix: currencyLabel(widget.item.currency),
                error: _amountError,
              ),
              ErrorText(_serverError),
              const SizedBox(height: 20),
              SubmitButton(label: 'ادفع', loading: _saving, onPressed: _submit),
            ],
          ],
        ),
      ),
    );
  }
}
