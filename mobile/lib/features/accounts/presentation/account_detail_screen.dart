import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/transaction_filter.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../transactions/presentation/transaction_tile.dart';
import 'account_detail_parts.dart';
import 'account_sheet.dart';
import 'card_summary_panel.dart';

const _recentLimit = 10;

class AccountDetailScreen extends ConsumerStatefulWidget {
  const AccountDetailScreen({
    super.key,
    required this.id,
    this.clock = DateTime.now,
  });

  final String id;

  /// Decides which day is called today.
  final DateTime Function() clock;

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

  Future<void> _openMenu(Account account) async {
    final action = await showAccountMenu(context, account, busy: _busy);
    if (action == null || !mounted) return;
    switch (action) {
      case AccountAction.edit:
        await showAccountSheet(context, editing: account);
      case AccountAction.archive:
        await _run(
          (actions) =>
              actions.updateAccount(widget.id, {'archived': !account.archived}),
        );
      case AccountAction.delete:
        await _delete();
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(accountDetailProvider(widget.id));
    final detail = async.value;

    return Scaffold(
      appBar: NasehAppBar(
        title: detail?.account.name ?? '',
        action: detail == null
            ? null
            : NasehIconButton(
                icon: Lucide.more,
                tooltip: 'خيارات الحساب',
                onPressed: () => _openMenu(detail.account),
              ),
      ),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(accountDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
              children: [
                BalanceCard(detail: detail),
                const SizedBox(height: 14),
                AccountShortcuts(account: detail.account),
                ErrorText(_error),
                if (detail.account.isCreditCard) ...[
                  const SizedBox(height: 14),
                  CardSummaryPanel(account: detail.account),
                ],
                const SizedBox(height: 14),
                _Recent(accountId: widget.id, now: widget.clock()),
              ],
            ),
    );
  }
}

class _Recent extends ConsumerWidget {
  const _Recent({required this.accountId, required this.now});

  final String accountId;
  final DateTime now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final filter = TransactionFilter(accountId: accountId);
    final async = ref.watch(transactionsProvider(filter));
    final items = async.value?.items.take(_recentLimit).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        SectionHeader(
          title: 'عمليات الحساب',
          action: 'عرض الكل',
          onTap: () => context.push('/accounts/$accountId/transactions'),
        ),
        if (items == null)
          AsyncBody(
            error: async.hasError ? errorMessage(async.error!) : null,
            onRetry: () => ref.invalidate(transactionsProvider(filter)),
          )
        else
          NasehCard(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
            child: items.isEmpty
                ? Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Text(
                      'مفيش عمليات على الحساب ده لسه.',
                      style: NasehType.body.copyWith(color: NasehColors.ink600),
                    ),
                  )
                : Column(
                    children: [
                      for (final transaction in items)
                        TransactionTile(
                          transaction: transaction,
                          accountId: accountId,
                          now: now,
                        ),
                    ],
                  ),
          ),
      ],
    );
  }
}
