import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show NumberFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import 'account_card.dart';
import 'account_sheet.dart';

final _count = NumberFormat.decimalPattern('ar_EG');

class AccountsScreen extends ConsumerStatefulWidget {
  const AccountsScreen({super.key});

  @override
  ConsumerState<AccountsScreen> createState() => _AccountsScreenState();
}

class _AccountsScreenState extends ConsumerState<AccountsScreen> {
  bool _showArchived = false;

  @override
  Widget build(BuildContext context) {
    final provider = _showArchived ? allAccountsProvider : accountsProvider;
    final async = ref.watch(provider);
    final data = async.value;

    return Scaffold(
      appBar: AppBar(
        actions: [
          TextButton.icon(
            onPressed: () => showAccountSheet(context),
            icon: const Icon(Icons.add),
            label: const Text('حساب جديد'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(provider);
          await ref
              .read(provider.future)
              .then<void>((_) {}, onError: (Object _) {});
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            const TabHeader(
              title: 'الحسابات',
              subtitle: 'البنوك والمحافظ والكاش، وكل واحد فيه كام.',
            ),
            if (data == null)
              AsyncBody(
                error: async.hasError ? errorMessage(async.error!) : null,
                onRetry: () => ref.invalidate(provider),
              )
            else if (data.accounts.isEmpty && !_showArchived)
              const _EmptyAccounts()
            else ...[
              _TotalCard(summary: data.summary),
              for (final kind in accountGroupOrder)
                ..._group(kind, data.accounts),
            ],
            if (data != null && (data.accounts.isNotEmpty || _showArchived))
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: Text(
                  'اعرض الحسابات المؤرشفة',
                  style: NasehTextStyles.caption.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
                value: _showArchived,
                onChanged: (value) =>
                    setState(() => _showArchived = value ?? false),
              ),
          ],
        ),
      ),
    );
  }

  List<Widget> _group(AccountKind kind, List<Account> all) {
    final accounts = [
      for (final account in all)
        if (account.kind == kind) account,
    ];
    if (accounts.isEmpty) return const [];
    return [
      const SizedBox(height: 24),
      Text(accountGroupLabels[kind]!, style: NasehTextStyles.h3),
      const SizedBox(height: 12),
      for (final account in accounts) ...[
        AccountCard(account: account),
        const SizedBox(height: 12),
      ],
    ];
  }
}

class _TotalCard extends StatelessWidget {
  const _TotalCard({required this.summary});

  final AccountsSummary summary;

  @override
  Widget build(BuildContext context) {
    final positive = [
      for (final entry in summary.byKind)
        if (entry.total > 0) entry,
    ];
    final positiveTotal = positive.fold<int>(0, (sum, e) => sum + e.total);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _label('كل فلوسك'),
                      MoneyText(
                        summary.total,
                        currency: summary.currency,
                        style: NasehTextStyles.numberXl,
                      ),
                      for (final other in summary.otherCurrencies)
                        MoneyText(
                          other.total,
                          currency: other.currency,
                          color: NasehColors.ink600,
                        ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    _label('من أول الشهر'),
                    MoneyText(
                      summary.changeThisPeriod,
                      currency: summary.currency,
                      style: NasehTextStyles.numberM,
                      signed: true,
                    ),
                  ],
                ),
              ],
            ),
            if (positiveTotal > 0) ...[
              const SizedBox(height: 20),
              _KindBar(entries: positive, total: positiveTotal),
              const SizedBox(height: 12),
              Wrap(
                spacing: 16,
                runSpacing: 8,
                children: [
                  for (final entry in positive)
                    _LegendItem(entry: entry, total: positiveTotal),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _label(String text) => Text(
    text,
    style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
  );
}

class _KindBar extends StatelessWidget {
  const _KindBar({required this.entries, required this.total});

  final List<KindTotal> entries;
  final int total;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(NasehRadius.pill),
      child: SizedBox(
        height: 12,
        child: Row(
          children: [
            for (var i = 0; i < entries.length; i++) ...[
              if (i > 0) const SizedBox(width: 2),
              Expanded(
                flex: (entries[i].total * 1000 ~/ total).clamp(1, 1000),
                child: ColoredBox(color: accountGroupColors[entries[i].kind]!),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({required this.entry, required this.total});

  final KindTotal entry;
  final int total;

  @override
  Widget build(BuildContext context) {
    final percent = _count.format((entry.total / total * 100).round());
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: accountGroupColors[entry.kind],
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: 6),
        Text(
          '${accountGroupLabels[entry.kind]!} · $percent٪',
          style: NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
        ),
      ],
    );
  }
}

class _EmptyAccounts extends StatelessWidget {
  const _EmptyAccounts();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            const Text('ضيف أول حساب', style: NasehTextStyles.h3),
            const SizedBox(height: 6),
            Text(
              'حساب البنك اللي بييجي عليه المرتب، أو فودافون كاش، أو الكاش اللي في جيبك.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 20),
            NasehButton(
              label: 'حساب جديد',
              variant: NasehButtonVariant.brand,
              icon: Icons.add,
              onPressed: () => showAccountSheet(context),
            ),
          ],
        ),
      ),
    );
  }
}
