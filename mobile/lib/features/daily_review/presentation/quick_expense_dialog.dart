import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/application/record_form.dart';
import '../../offline/application/transaction_outbox.dart';
import '../../offline/presentation/outbox_text.dart';
import '../../../core/localization/app_language.dart';

class QuickExpenseDialog extends ConsumerStatefulWidget {
  const QuickExpenseDialog({super.key, required this.title});

  final String title;

  @override
  ConsumerState<QuickExpenseDialog> createState() => _QuickExpenseDialogState();
}

class _QuickExpenseDialogState extends ConsumerState<QuickExpenseDialog> {
  final _amount = TextEditingController();
  String? _account;
  String? _category;
  String? _error;
  bool _saving = false;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final amount = parsePiastres(_amount.text);
    if (amount == null || _account == null || _category == null) {
      setState(
        () => _error = tr(
          'اكتب المبلغ واختار الحساب والفئة.',
          'Enter the amount and choose an account and category.',
        ),
      );
      return;
    }
    if (_saving) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    final form = RecordForm(
      type: RecordType.expense,
      occurredAt: DateTime.now(),
      amount: toInputText(amount),
      accountId: _account!,
      categoryId: _category!,
      title: widget.title,
    );
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    final queued = nasehTranslate(context, savedOfflineNotice);
    try {
      final result = await ref
          .read(financeActionsProvider)
          .recordTransaction(toCreateBody(form, needsToAmount: false));
      navigator.pop();
      if (result == RecordResult.queued) {
        messenger.showSnackBar(SnackBar(content: Text(queued)));
      }
    } on Object catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = errorMessage(error);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider);
    final categories = ref.watch(categoriesProvider);
    final list = accounts.value?.accounts;
    final cats = categories.value;
    final error = accounts.error ?? categories.error;
    return AlertDialog(
      title: Text(
        tr(
          'سجّل ${widget.title}',
          'Record ${nasehTranslate(context, widget.title)}',
        ),
      ),
      content: SingleChildScrollView(
        child: list == null || cats == null
            ? AsyncBody(
                error: error == null ? null : errorMessage(error),
                onRetry: () {
                  ref
                    ..invalidate(accountsProvider)
                    ..invalidate(categoriesProvider);
                },
              )
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: _amount,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: InputDecoration(
                      labelText: nasehTranslate(context, 'المبلغ'),
                    ),
                  ),
                  const SizedBox(height: 12),
                  NasehSelectField<String>(
                    isExpanded: true,
                    menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
                    initialValue: _account,
                    decoration: InputDecoration(
                      labelText: nasehTranslate(context, 'الحساب'),
                    ),
                    items: [
                      for (final account in list.where((a) => !a.archived))
                        DropdownMenuItem(
                          value: account.id,
                          child: Text(account.name),
                        ),
                    ],
                    onChanged: _saving
                        ? null
                        : (value) => setState(() => _account = value),
                  ),
                  const SizedBox(height: 12),
                  NasehSelectField<String>(
                    isExpanded: true,
                    menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
                    initialValue: _category,
                    decoration: InputDecoration(
                      labelText: nasehTranslate(context, 'الفئة'),
                    ),
                    items: [
                      for (final category in cats.where(
                        (c) => !c.archived && c.kind == CategoryKind.expense,
                      ))
                        DropdownMenuItem(
                          value: category.id,
                          child: Text(category.ref.name),
                        ),
                    ],
                    onChanged: _saving
                        ? null
                        : (value) => setState(() => _category = value),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 12),
                    Text(_error!),
                  ],
                  const SizedBox(height: 16),
                  NasehButton(
                    label: 'سجّل المصروف',
                    onPressed: _save,
                    loading: _saving,
                  ),
                ],
              ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(),
          child: const NasehText('إلغاء'),
        ),
      ],
    );
  }
}
