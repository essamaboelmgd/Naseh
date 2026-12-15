import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../accounts/presentation/account_sheet.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../subscription/presentation/plan_card.dart';
import '../../transactions/presentation/transaction_tile.dart';
import 'budgets_card.dart';
import 'debts_card.dart';
import 'home_shell.dart';
import 'spending_hero.dart';
import 'top_categories.dart';
import 'upcoming_card.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key, this.clock = DateTime.now});

  /// Where the greeting reads the time from.
  final DateTime Function() clock;

  String _greeting(DateTime now) => now.hour < 12 ? 'صباح الخير' : 'مساء الخير';

  Future<void> _refresh(WidgetRef ref) async {
    ref.invalidate(dashboardProvider);
    await Future.wait([
      ref
          .read(dashboardProvider.future)
          .then<void>((_) {}, onError: (Object _) {}),
      ref.read(sessionProvider.notifier).reload(),
    ]);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(meProvider).user;
    final dashboard = ref.watch(dashboardProvider);
    final data = dashboard.value;

    return Scaffold(
      appBar: AppBar(
        title: const Logo(size: 30),
        actions: [
          IconButton(
            tooltip: 'الإعدادات',
            onPressed: () => context.push('/settings'),
            icon: const Icon(Icons.settings_outlined),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => _refresh(ref),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            TabHeader(
              title: '${_greeting(clock())}، ${user.name ?? ''}',
              subtitle: 'ده ملخص فلوسك الشهر ده.',
            ),
            if (data != null)
              ..._content(context, data)
            else
              AsyncBody(
                error: dashboard.hasError
                    ? errorMessage(dashboard.error!)
                    : null,
                onRetry: () => ref.invalidate(dashboardProvider),
              ),
            const SizedBox(height: 16),
            const CurrentPlanCard(showDetailsLink: true),
          ],
        ),
      ),
    );
  }

  List<Widget> _content(BuildContext context, Dashboard data) {
    if (!data.hasAccounts) return [const _EmptyAccounts()];
    return [
      SpendingHero(dashboard: data),
      const SizedBox(height: 12),
      _MiniCards(data: data),
      const SizedBox(height: 16),
      _RecentCard(data: data),
      if (data.upcoming.isNotEmpty) ...[
        const SizedBox(height: 16),
        UpcomingCard(items: data.upcoming),
      ],
      if (data.budgets.isNotEmpty) ...[
        const SizedBox(height: 16),
        BudgetsCard(budgets: data.budgets),
      ],
      if (!data.debts.isEmpty) ...[
        const SizedBox(height: 16),
        DebtsCard(debts: data.debts, currency: data.currency),
      ],
      const SizedBox(height: 16),
      TopCategories(dashboard: data),
    ];
  }
}

class _MiniCards extends StatelessWidget {
  const _MiniCards({required this.data});

  final Dashboard data;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: _Mini(
            label: 'دخل الشهر',
            value: data.income.total,
            currency: data.currency,
            color: NasehColors.brand600,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _Mini(
            label: 'كل حساباتك',
            value: data.accounts.summary.total,
            currency: data.currency,
          ),
        ),
      ],
    );
  }
}

class _Mini extends StatelessWidget {
  const _Mini({
    required this.label,
    required this.value,
    required this.currency,
    this.color,
  });

  final String label;
  final int value;
  final String currency;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.ink600,
              ),
            ),
            const SizedBox(height: 4),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: AlignmentDirectional.centerStart,
              child: MoneyText(
                value,
                currency: currency,
                style: NasehTextStyles.numberM,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RecentCard extends StatelessWidget {
  const _RecentCard({required this.data});

  final Dashboard data;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('آخر العمليات', style: NasehTextStyles.h3),
                ),
                TextButton(
                  onPressed: () => context.go('/transactions'),
                  child: const Text('كل العمليات'),
                ),
              ],
            ),
            if (data.recent.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text(
                  'لسه مسجلتش عمليات الشهر ده.',
                  style: NasehTextStyles.body.copyWith(
                    color: NasehColors.ink600,
                  ),
                ),
              )
            else
              for (final transaction in data.recent)
                TransactionTile(transaction: transaction),
          ],
        ),
      ),
    );
  }
}

class _EmptyAccounts extends StatelessWidget {
  const _EmptyAccounts();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NasehColors.brand50,
                borderRadius: BorderRadius.circular(NasehRadius.md),
              ),
              child: const Icon(
                Icons.account_balance_wallet_outlined,
                color: NasehColors.brand600,
              ),
            ),
            const SizedBox(height: 14),
            const Text('لسه مفيش حسابات', style: NasehTextStyles.h3),
            const SizedBox(height: 6),
            Text(
              'ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 20),
            NasehButton(
              label: 'ضيف أول حساب',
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
