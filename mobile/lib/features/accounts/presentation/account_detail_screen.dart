import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/transaction_filter.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_sheet.dart';
import '../../transactions/presentation/transaction_tile.dart';
import 'account_sheet.dart';
import 'card_summary_panel.dart';
import 'adjust_balance_dialog.dart';

const _recentLimit = 10;
final _shortDate = DateFormat('d MMM', 'ar_EG');

class AccountDetailScreen extends ConsumerStatefulWidget {
  const AccountDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<AccountDetailScreen> createState() =>
      _AccountDetailScreenState();
}

class _AccountDetailScreenState extends ConsumerState<AccountDetailScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function(FinanceActions actions) action,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('تمسح الحساب؟'),
        content: const Text('أكيد؟ هيتمسح هو وكل عملياته'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
            child: const Text('امسح الحساب'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await _run((actions) async {
      await actions.deleteAccount(widget.id);
      if (mounted) context.pop();
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(accountDetailProvider(widget.id));
    final detail = async.value;

    return Scaffold(
      appBar: AppBar(),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(accountDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Summary(detail: detail),
                if (detail.account.isCreditCard) ...[
                  const SizedBox(height: 16),
                  CardSummaryPanel(account: detail.account),
                ],
                const SizedBox(height: 16),
                _Recent(accountId: widget.id),
                const SizedBox(height: 16),
                _Actions(
                  account: detail.account,
                  busy: _busy,
                  onArchive: () => _run(
                    (actions) => actions.updateAccount(widget.id, {
                      'archived': !detail.account.archived,
                    }),
                  ),
                  onDelete: _delete,
                ),
                ErrorText(_error),
              ],
            ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.detail});

  final AccountDetail detail;

  @override
  Widget build(BuildContext context) {
    final account = detail.account;
    final history = detail.history;
    final last4 = account.last4;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                IconBadge(
                  icon: accountKindIcon(account.kind),
                  tone: 'green',
                  size: 44,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(account.name, style: NasehTextStyles.h2),
                      Text(
                        '${accountKindLabels[account.kind]!}'
                        '${last4 == null ? '' : ' · ${maskedNumber(last4)}'}'
                        '${account.archived ? ' · مؤرشف' : ''}',
                        style: NasehTextStyles.caption.copyWith(
                          color: NasehColors.ink600,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            MoneyText(
              account.balance,
              currency: account.currency,
              style: NasehTextStyles.numberXl,
            ),
            if (history.length > 1) ...[
              const SizedBox(height: 16),
              LineChart(
                values: [for (final point in history) point.balance],
                color: NasehColors.brand500,
                fromZero: false,
                height: 72,
                semanticLabel: 'الرصيد آخر ٣٠ يوم',
              ),
              const SizedBox(height: 4),
              Directionality(
                textDirection: TextDirection.ltr,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    for (final point in [history.first, history.last])
                      Text(
                        _shortDate.format(DateTime.parse(point.date)),
                        style: NasehTextStyles.micro.copyWith(
                          color: NasehColors.ink400,
                        ),
                      ),
                  ],
                ),
              ),
            ],
            if (!account.archived) ...[
              const SizedBox(height: 16),
              NasehButton(
                label: 'سجّل عملية',
                variant: NasehButtonVariant.brand,
                icon: Icons.add,
                onPressed: () =>
                    showRecordSheet(context, accountId: account.id),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Recent extends ConsumerWidget {
  const _Recent({required this.accountId});

  final String accountId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final filter = TransactionFilter(accountId: accountId);
    final async = ref.watch(transactionsProvider(filter));
    final items = async.value?.items.take(_recentLimit).toList();

    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('آخر العمليات', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            if (items == null)
              AsyncBody(
                error: async.hasError ? errorMessage(async.error!) : null,
                onRetry: () => ref.invalidate(transactionsProvider(filter)),
              )
            else if (items.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text(
                  'مفيش عمليات على الحساب ده لسه.',
                  style: NasehTextStyles.body.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
              )
            else
              for (final transaction in items)
                TransactionTile(transaction: transaction, accountId: accountId),
          ],
        ),
      ),
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.account,
    required this.busy,
    required this.onArchive,
    required this.onDelete,
  });

  final Account account;
  final bool busy;
  final VoidCallback onArchive;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Column(
        children: [
          ListTile(
            leading: const Icon(Icons.balance_outlined),
            title: const Text('عدّل الرصيد'),
            onTap: () => showAdjustBalanceDialog(context, account),
          ),
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('تعديل البيانات'),
            onTap: () => showAccountSheet(context, editing: account),
          ),
          ListTile(
            enabled: !busy,
            leading: Icon(
              account.archived
                  ? Icons.unarchive_outlined
                  : Icons.archive_outlined,
            ),
            title: Text(account.archived ? 'رجّعه من الأرشيف' : 'أرشف الحساب'),
            onTap: onArchive,
          ),
          ListTile(
            enabled: !busy,
            leading: const Icon(
              Icons.delete_outline,
              color: NasehColors.danger500,
            ),
            title: Text(
              'امسح الحساب',
              style: NasehTextStyles.body.copyWith(
                color: NasehColors.danger500,
              ),
            ),
            onTap: onDelete,
          ),
        ],
      ),
    );
  }
}
