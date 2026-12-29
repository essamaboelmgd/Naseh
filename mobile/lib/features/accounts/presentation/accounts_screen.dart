import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import 'account_card.dart';
import 'account_sheet.dart';
import 'payment_methods_screen.dart';

class AccountsScreen extends ConsumerStatefulWidget {
  const AccountsScreen({super.key});

  @override
  ConsumerState<AccountsScreen> createState() => _AccountsScreenState();
}

class _AccountsScreenState extends ConsumerState<AccountsScreen> {
  bool _showArchived = false;

  Future<void> _reorder(List<Account> accounts) async {
    final ordered = [...accounts.where((account) => !account.archived)];
    final changed = await showModalBottomSheet<List<String>>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, update) => SafeArea(
          child: SizedBox(
            height: MediaQuery.sizeOf(context).height * 0.65,
            child: Column(
              children: [
                SheetHeader(
                  title: 'ترتيب الحسابات',
                  onClose: () => Navigator.pop(context),
                ),
                Expanded(
                  child: ReorderableListView.builder(
                    itemCount: ordered.length,
                    onReorderItem: (oldIndex, newIndex) => update(() {
                      ordered.insert(newIndex, ordered.removeAt(oldIndex));
                    }),
                    itemBuilder: (context, index) => ListTile(
                      key: ValueKey(ordered[index].id),
                      title: Text(ordered[index].name),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(20),
                  child: NasehButton(
                    label: 'حفظ',
                    onPressed: () => Navigator.pop(
                      context,
                      ordered.map((account) => account.id).toList(),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (changed == null || !mounted) return;
    try {
      await ref.read(financeActionsProvider).reorderAccounts(changed);
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = _showArchived ? allAccountsProvider : accountsProvider;
    final async = ref.watch(provider);
    final data = async.value;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(provider);
            await ref
                .read(provider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'حساباتك',
                actions: [
                  if (!_showArchived && (data?.accounts.length ?? 0) > 1)
                    NasehIconButton(
                      icon: Lucide.list,
                      tooltip: 'ترتيب الحسابات',
                      onPressed: () => _reorder(data!.accounts),
                    ),
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'حساب جديد',
                    style: NasehIconStyle.ink,
                    onPressed: () => showAccountSheet(context),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (data == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(provider),
                )
              else if (data.accounts.isEmpty && !_showArchived)
                const _EmptyAccounts()
              else ...[
                _TotalCard(list: data),
                const SizedBox(height: 12),
                NasehButton(
                  label: 'وسائل الدفع المرتبطة',
                  variant: NasehButtonVariant.secondary,
                  onPressed: () =>
                      Navigator.of(context, rootNavigator: true).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const PaymentMethodsScreen(),
                        ),
                      ),
                ),
                for (final kind in accountGroupOrder) ..._group(kind, data),
              ],
              if (data != null && (data.accounts.isNotEmpty || _showArchived))
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: NasehText(
                    'اعرض الحسابات المؤرشفة',
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                  value: _showArchived,
                  onChanged: (value) =>
                      setState(() => _showArchived = value ?? false),
                ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _group(AccountKind kind, AccountList list) {
    final accounts = [
      for (final account in list.accounts)
        if (account.kind == kind) account,
    ];
    if (accounts.isEmpty) return const [];
    final total = list.summary.byKind
        .where((entry) => entry.kind == kind)
        .firstOrNull;
    final style = NasehType.captionMedium.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return [
      Padding(
        padding: const EdgeInsets.fromLTRB(4, 18, 4, 14),
        child: Row(
          children: [
            Expanded(child: Text(accountGroupLabels[kind]!, style: style)),
            if (total != null)
              Text(
                formatMoney(total.total, currency: list.summary.currency),
                style: style,
              ),
          ],
        ),
      ),
      NasehCard(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        child: Column(
          children: [
            for (final account in accounts) AccountCard(account: account),
          ],
        ),
      ),
    ];
  }
}

/// Everything the user has, on the brand gradient.
class _TotalCard extends StatelessWidget {
  const _TotalCard({required this.list});

  final AccountList list;

  @override
  Widget build(BuildContext context) {
    final summary = list.summary;
    final change = summary.changeThisPeriod;
    final white = NasehType.bodyStrong.copyWith(color: Colors.white);
    final count = list.accounts.where((a) => !a.archived).length;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(NasehShape.dialog),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [NasehColors.brand400, NasehColors.brand500],
          stops: [0, 0.714],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          NasehText('إجمالي فلوسك', style: white),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              spacing: 8,
              children: [
                Text(
                  formatAmount(summary.total),
                  textDirection: TextDirection.ltr,
                  style: NasehType.display.copyWith(color: Colors.white),
                ),
                Text(currencyLabel(summary.currency), style: white),
              ],
            ),
          ),
          for (final other in summary.otherCurrencies)
            Text(
              formatMoney(other.total, currency: other.currency),
              style: white,
            ),
          const SizedBox(height: 4),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _Glass(label: accountCount(count)),
              if (change != 0)
                _Glass(
                  icon: change > 0 ? Lucide.arrowUp : Lucide.arrowDown,
                  label: tr(
                    '${formatSigned(change)} الشهر ده',
                    '${formatSigned(change)} this month',
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// "4 حسابات", following Arabic number agreement.
String accountCount(int count) => switch (count) {
  1 => tr('حساب واحد', '1 account'),
  2 => tr('حسابين', '2 accounts'),
  >= 3 && <= 10 => tr('$count حسابات', '$count accounts'),
  _ => tr('$count حساب', '$count accounts'),
};

class _Glass extends StatelessWidget {
  const _Glass({required this.label, this.icon});

  final String label;
  final LucideIconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: const ShapeDecoration(
        color: Color(0x33FFFFFF),
        shape: StadiumBorder(),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          if (icon != null) LucideIcon(icon!, size: 14, color: Colors.white),
          NasehText(
            label,
            style: NasehType.captionMedium.copyWith(color: Colors.white),
          ),
        ],
      ),
    );
  }
}

class _EmptyAccounts extends StatelessWidget {
  const _EmptyAccounts();

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Lucide.wallet,
      title: 'ضيف أول حساب',
      body:
          'حساب البنك اللي بييجي عليه المرتب، أو فودافون كاش، أو الكاش اللي في جيبك.',
      action: NasehButton(
        label: 'حساب جديد',
        icon: Lucide.plus,
        onPressed: () => showAccountSheet(context),
      ),
    );
  }
}
