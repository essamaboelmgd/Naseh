import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';

class PaymentMethodsScreen extends ConsumerWidget {
  const PaymentMethodsScreen({super.key});

  Future<void> _edit(
    BuildContext context,
    WidgetRef ref,
    List<Account> banks, [
    LinkedPaymentMethod? method,
  ]) async {
    final result = await showDialog<({String name, String accountId})>(
      context: context,
      builder: (context) => _MethodEditor(banks: banks, method: method),
    );
    if (result == null || !context.mounted) return;
    try {
      await ref.read(financeActionsProvider).savePaymentMethod({
        'name': result.name,
        'accountId': result.accountId,
        if (method?.institution != null) 'institution': method!.institution,
      }, id: method?.id);
    } on ApiException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  Future<void> _delete(
    BuildContext context,
    WidgetRef ref,
    LinkedPaymentMethod method,
  ) async {
    final confirmed = await showNasehConfirm(
      context,
      title: 'احذف وسيلة الدفع',
      message: 'رصيد الحساب والعمليات السابقة هيفضلوا محفوظين.',
      confirmLabel: 'احذف',
    );
    if (!confirmed || !context.mounted) return;
    try {
      await ref.read(financeActionsProvider).deletePaymentMethod(method.id);
    } on ApiException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accounts = ref.watch(accountsProvider);
    final methods = ref.watch(paymentMethodsProvider);
    final banks =
        accounts.value?.accounts
            .where(
              (account) =>
                  account.kind == AccountKind.bank && !account.archived,
            )
            .toList() ??
        [];
    return Scaffold(
      appBar: const NasehAppBar(title: 'وسائل الدفع المرتبطة'),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const NasehText(
            'اربط وسيلة الدفع بحساب البنك الفعلي. كده رصيدها بيتحسب مرة واحدة. لو محفظة برصيد مستقل ضيفها كحساب.',
          ),
          const SizedBox(height: 16),
          if (methods.value == null || accounts.value == null)
            AsyncBody(
              error: methods.hasError
                  ? errorMessage(methods.error!)
                  : accounts.hasError
                  ? errorMessage(accounts.error!)
                  : null,
              onRetry: () {
                ref.invalidate(paymentMethodsProvider);
                ref.invalidate(accountsProvider);
              },
            )
          else ...[
            if (banks.isEmpty) const NasehText('ضيف حساب بنكي الأول.'),
            for (final method in methods.value!)
              Card(
                child: ListTile(
                  title: Text(method.name),
                  subtitle: Text(
                    banks
                            .where((bank) => bank.id == method.accountId)
                            .firstOrNull
                            ?.name ??
                        '—',
                  ),
                  onTap: () => _edit(context, ref, banks, method),
                  trailing: IconButton(
                    icon: const Icon(Icons.delete_outline),
                    tooltip: nasehTranslate(context, 'احذف'),
                    onPressed: () => _delete(context, ref, method),
                  ),
                ),
              ),
            const SizedBox(height: 16),
            NasehButton(
              label: 'ضيف وسيلة دفع',
              onPressed: banks.isEmpty
                  ? null
                  : () => _edit(context, ref, banks),
            ),
          ],
        ],
      ),
    );
  }
}

class _MethodEditor extends StatefulWidget {
  const _MethodEditor({required this.banks, this.method});
  final List<Account> banks;
  final LinkedPaymentMethod? method;

  @override
  State<_MethodEditor> createState() => _MethodEditorState();
}

class _MethodEditorState extends State<_MethodEditor> {
  late String _name = widget.method?.name ?? '';
  late String? _accountId = widget.method?.accountId;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const SizedBox(
      width: double.infinity,
      child: NasehText('وسيلة دفع مرتبطة', textAlign: TextAlign.center),
    ),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextFormField(
            initialValue: _name,
            maxLength: 40,
            onChanged: (value) => setState(() => _name = value),
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'اسم وسيلة الدفع'),
            ),
          ),
          NasehDropdown<String>(
            value: _accountId,
            hint: 'اختار حساب البنك',
            items: [
              for (final bank in widget.banks)
                DropdownMenuItem(value: bank.id, child: Text(bank.name)),
            ],
            onChanged: (value) => setState(() => _accountId = value),
          ),
        ],
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const NasehText('إلغاء'),
      ),
      TextButton(
        onPressed:
            _name.trim().isNotEmpty &&
                widget.banks.any((bank) => bank.id == _accountId)
            ? () => Navigator.pop(context, (
                name: _name.trim(),
                accountId: _accountId!,
              ))
            : null,
        child: const NasehText('حفظ'),
      ),
    ],
  );
}
