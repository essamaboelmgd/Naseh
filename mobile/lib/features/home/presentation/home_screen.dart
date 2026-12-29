import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/system_bars.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../accounts/presentation/account_sheet.dart';
import '../../auth/application/session_controller.dart';
import '../../daily_review/data/daily_review_provider.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../subscription/presentation/plan_card.dart';
import '../../transactions/presentation/transaction_tile.dart';
import '../../offline/presentation/outbox_strip.dart';
import 'budgets_card.dart';
import 'debts_card.dart';
import 'flow_summary.dart';
import 'home_accounts.dart';
import 'goals_card.dart';
import 'home_hero.dart';
import 'home_shell.dart';
import 'safe_to_spend_card.dart';
import 'top_categories.dart';
import 'upcoming_card.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  Future<void> _refresh(WidgetRef ref) async {
    ref
      ..invalidate(dashboardProvider)
      ..invalidate(accountsProvider);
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
    final streak = ref.watch(dailyReviewProvider).value?.streak;
    final data = dashboard.value;

    return Scaffold(
      body: AnnotatedRegion<SystemUiOverlayStyle>(
        value: systemBars(context, onBrand: true),
        child: RefreshIndicator(
          onRefresh: () => _refresh(ref),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                HomeHero(
                  key: AppTourAnchors.hero,
                  name: user.name,
                  streak: streak,
                  dashboard: data != null && data.hasAccounts ? data : null,
                ),
                _Sheet(
                  children: [
                    if (ref.watch(outboxNoticeProvider))
                      _inset(const OutboxStrip()),
                    if (data == null)
                      _inset(
                        AsyncBody(
                          error: dashboard.hasError
                              ? errorMessage(dashboard.error!)
                              : null,
                          onRetry: () => ref.invalidate(dashboardProvider),
                        ),
                      )
                    else
                      ..._content(context, data),
                    _inset(const CurrentPlanCard(showDetailsLink: true)),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  static Widget _inset(Widget child) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 20),
    child: child,
  );

  List<Widget> _content(BuildContext context, Dashboard data) {
    if (!data.hasAccounts) return [_inset(const _EmptyAccounts())];
    return [
      HomeAccounts(
        key: AppTourAnchors.accounts,
        accounts: data.accounts.accounts,
      ),
      if (data.safeToSpend != null)
        _inset(
          SafeToSpendCard(
            key: AppTourAnchors.safeToSpend,
            safe: data.safeToSpend!,
          ),
        ),
      _inset(FlowSummary(dashboard: data)),
      if (data.budgets.isNotEmpty) _inset(BudgetsCard(budgets: data.budgets)),
      if (data.goals.isNotEmpty) _inset(GoalsCard(goals: data.goals)),
      _inset(_RecentCard(data: data)),
      if (data.upcoming.isNotEmpty) _inset(UpcomingCard(items: data.upcoming)),
      if (!data.debts.isEmpty)
        _inset(DebtsCard(debts: data.debts, currency: data.currency)),
      _inset(TopCategories(dashboard: data)),
    ];
  }
}

/// The canvas panel that rides up over the bottom of the gradient.
class _Sheet extends StatelessWidget {
  const _Sheet({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Transform.translate(
      offset: const Offset(0, -HomeHero.overlap),
      child: Container(
        padding: const EdgeInsets.only(top: 10, bottom: bottomNavClearance),
        decoration: BoxDecoration(
          color: NasehPalette.of(context).canvas,
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(NasehShape.sheet),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 18,
          children: [const SheetHandle(), ...children],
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
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SectionHeader(
            title: 'آخر العمليات',
            action: 'كل العمليات',
            onTap: () => context.push('/transactions'),
          ),
          const SizedBox(height: 6),
          if (data.recent.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: NasehText(
                'لسه مسجلتش عمليات الشهر ده.',
                style: NasehType.body.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            )
          else
            for (final transaction in data.recent)
              TransactionTile(transaction: transaction),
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
      title: 'لسه مفيش حسابات',
      body:
          'ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا.',
      action: NasehButton(
        label: 'ضيف أول حساب',
        icon: Lucide.plus,
        onPressed: () => showAccountSheet(context),
      ),
    );
  }
}
