import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_sheet.dart';
import 'refund_sheet.dart';

final _date = DateFormat('d MMMM y', 'ar_EG');
final _time = DateFormat.jm('ar_EG');

class TransactionDetailScreen extends ConsumerStatefulWidget {
  const TransactionDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<TransactionDetailScreen> createState() =>
      _TransactionDetailScreenState();
}

class _TransactionDetailScreenState
    extends ConsumerState<TransactionDetailScreen> {
  bool _deleting = false;
  String? _error;

  Future<void> _confirmDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('تمسح العملية؟'),
        content: const Text('العملية هتتمسح ورصيد الحساب هيتعدّل.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
            child: const Text('أكيد، امسحها'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    setState(() {
      _deleting = true;
      _error = null;
    });
    try {
      await ref.read(financeActionsProvider).deleteTransaction(widget.id);
      if (mounted) context.pop();
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _deleting = false;
          _error = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(transactionProvider(widget.id));
    final transaction = async.value;

    return Scaffold(
      appBar: AppBar(),
      body: transaction == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(transactionProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Header(transaction: transaction),
                const SizedBox(height: 20),
                _Facts(transaction: transaction),
                ErrorText(_error),
                const SizedBox(height: 20),
                _Actions(
                  transaction: transaction,
                  deleting: _deleting,
                  onDelete: _confirmDelete,
                ),
              ],
            ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.transaction});

  final Transaction transaction;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        transactionBadge(transaction, size: 56),
        const SizedBox(height: 16),
        Text(
          transactionTypeLabel(transaction),
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
        Text(transactionTitle(transaction), style: NasehTextStyles.h2),
        const SizedBox(height: 8),
        MoneyText(
          transaction.signedAmount(),
          currency: transaction.currency,
          style: NasehTextStyles.numberL,
          signed: true,
        ),
      ],
    );
  }
}

class _Facts extends StatelessWidget {
  const _Facts({required this.transaction});

  final Transaction transaction;

  @override
  Widget build(BuildContext context) {
    final t = transaction;
    final currency = currencyLabel(t.currency);
    final moment = t.occurredAt.toLocal();
    final rows = <(String, String)>[
      ('التاريخ', '${_date.format(moment)} · ${_time.format(moment)}'),
      (t.type == TransactionType.transfer ? 'من' : 'الحساب', t.account.name),
      if (t.toAccount != null) ('إلى', t.toAccount!.name),
      if (t.debt != null) ('الشخص', t.debt!.personName),
      if (t.category != null) ('الفئة', t.category!.name),
      if (t.fee > 0) ('الرسوم', '${formatAmount(t.fee)} $currency'),
      if (t.toAmount != null && t.toAccount != null)
        ('وصل', formatAmount(t.toAmount!)),
      if (t.refundedAmount > 0)
        ('اترجع منها', '${formatAmount(t.refundedAmount)} $currency'),
      if (t.excludeFromStats) ('الإحصائيات', 'مش محسوبة'),
      if (t.note != null && t.note!.isNotEmpty) ('ملاحظة', t.note!),
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Column(
          children: [
            for (var i = 0; i < rows.length; i++) ...[
              if (i > 0)
                const Divider(height: 1, color: NasehColors.lineDefault),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 14),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      rows[i].$1,
                      style: NasehTextStyles.body.copyWith(
                        color: NasehColors.ink600,
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Text(
                        rows[i].$2,
                        textAlign: TextAlign.end,
                        style: NasehTextStyles.bodyStrong,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.transaction,
    required this.deleting,
    required this.onDelete,
  });

  final Transaction transaction;
  final bool deleting;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final debt = transaction.debt;
    if (transaction.isDebt) {
      return Column(
        children: [
          Text(
            'العملية دي تبع دين، عدّلها من الديون.',
            textAlign: TextAlign.center,
            style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
          ),
          if (debt != null) ...[
            const SizedBox(height: 12),
            NasehButton(
              label: 'افتح الدين',
              variant: NasehButtonVariant.brand,
              icon: Icons.open_in_new,
              onPressed: () => context.push('/debts/${debt.id}'),
            ),
          ],
        ],
      );
    }
    return Column(
      children: [
        NasehButton(
          label: 'تعديل',
          variant: NasehButtonVariant.secondary,
          icon: Icons.edit_outlined,
          onPressed: () => showRecordSheet(context, editing: transaction),
        ),
        if (transaction.canRefund) ...[
          const SizedBox(height: 10),
          NasehButton(
            label: 'استرجاع',
            variant: NasehButtonVariant.secondary,
            icon: Icons.undo,
            onPressed: () => showRefundSheet(context, transaction),
          ),
        ],
        const SizedBox(height: 10),
        NasehButton(
          label: 'مسح',
          variant: NasehButtonVariant.danger,
          icon: Icons.delete_outline,
          loading: deleting,
          onPressed: onDelete,
        ),
      ],
    );
  }
}
