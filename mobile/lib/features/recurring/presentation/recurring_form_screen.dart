import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/recurring_form.dart';
import 'recurring_form_fields.dart';
import '../../../core/localization/app_language.dart';

/// Opens the page to add a payment, to edit [editing], or to start from
/// [prefill].
Future<void> showRecurringForm(
  BuildContext context, {
  Recurring? editing,
  RecurringForm? prefill,
}) => Navigator.of(context, rootNavigator: true).push<void>(
  MaterialPageRoute<void>(
    builder: (_) => RecurringFormScreen(editing: editing, prefill: prefill),
  ),
);

class RecurringFormScreen extends ConsumerWidget {
  const RecurringFormScreen({super.key, this.editing, this.prefill});

  final Recurring? editing;
  final RecurringForm? prefill;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider);
    final categories = ref.watch(categoriesProvider);
    final loadedAccounts = accounts.value;
    final loadedCategories = categories.value;
    final error = accounts.error ?? categories.error;

    return Scaffold(
      appBar: NasehAppBar(
        title: editing == null
            ? tr('التزام جديد', 'New commitment')
            : tr('تعديل الالتزام', 'Edit recurring bill'),
        balanced: false,
      ),
      body: loadedAccounts == null || loadedCategories == null
          ? AsyncBody(
              error: error == null ? null : errorMessage(error),
              onRetry: () {
                ref
                  ..invalidate(accountsProvider)
                  ..invalidate(categoriesProvider);
              },
            )
          : _RecurringEditor(
              accounts: loadedAccounts.accounts,
              categories: loadedCategories,
              editing: editing,
              prefill: prefill,
            ),
    );
  }
}

class _RecurringEditor extends ConsumerStatefulWidget {
  const _RecurringEditor({
    required this.accounts,
    required this.categories,
    required this.editing,
    required this.prefill,
  });

  final List<Account> accounts;
  final List<Category> categories;
  final Recurring? editing;
  final RecurringForm? prefill;

  @override
  ConsumerState<_RecurringEditor> createState() => _RecurringEditorState();
}

class _RecurringEditorState extends ConsumerState<_RecurringEditor> {
  late RecurringForm _form;
  final _name = TextEditingController();
  final _amount = TextEditingController();
  final _total = TextEditingController();

  RecurringErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  Recurring? get _editing => widget.editing;

  @override
  void initState() {
    super.initState();
    final editing = _editing;
    final now = DateTime.now();
    _form = editing != null
        ? RecurringForm.editing(editing)
        : widget.prefill ??
              RecurringForm(
                nextDueDate: DateTime(now.year, now.month, now.day),
              );
    _name.text = _form.name;
    _amount.text = _form.amount;
    _total.text = _form.totalInstallments;
  }

  @override
  void dispose() {
    for (final controller in [_name, _amount, _total]) {
      controller.dispose();
    }
    super.dispose();
  }

  RecurringForm _snapshot() => _form.copyWith(
    name: _name.text,
    amount: _amount.text,
    totalInstallments: _total.text,
  );

  void _update(RecurringForm Function(RecurringForm form) change) =>
      setState(() => _form = change(_snapshot()));

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateRecurring(form);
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
      final actions = ref.read(financeActionsProvider);
      final editing = _editing;
      if (editing == null) {
        await actions.createRecurring(toCreateRecurringBody(form));
      } else {
        await actions.updateRecurring(editing.id, toUpdateRecurringBody(form));
      }
      navigator.pop();
    } on ApiException catch (error) {
      if (error.isPlanLimit) {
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
    return RecurringFormFields(
      form: _form,
      name: _name,
      amount: _amount,
      total: _total,
      errors: _errors,
      serverError: _serverError,
      saving: _saving,
      editing: _editing,
      accounts: widget.accounts,
      categories: widget.categories,
      onChange: _update,
      onSubmit: _submit,
    );
  }
}
