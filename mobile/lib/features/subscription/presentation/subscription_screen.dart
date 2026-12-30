import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/config/app_config.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';
import 'billing_extras.dart';
import 'buy_dialog.dart';
import 'order_card.dart';
import 'plan_card.dart';
import 'plan_offer_card.dart';

/// How often an open page looks for the admin's answer to a pending request.
const _pendingCheck = Duration(seconds: 30);

class SubscriptionScreen extends ConsumerStatefulWidget {
  const SubscriptionScreen({super.key});

  @override
  ConsumerState<SubscriptionScreen> createState() => _SubscriptionScreenState();
}

class _SubscriptionScreenState extends ConsumerState<SubscriptionScreen>
    with WidgetsBindingObserver {
  String? _notice;
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Future<void>.microtask(_refresh);
    _timer = Timer.periodic(_pendingCheck, (_) => _refreshWhilePending());
  }

  @override
  void dispose() {
    _timer.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _refresh();
  }

  void _refreshWhilePending() {
    if (!mounted || !AppConfig.manualBilling) return;
    final orders = ref.read(billingOrdersProvider).value ?? const [];
    if (orders.any(
      (order) => order.status == SubscriptionOrderStatus.pending,
    )) {
      _refresh();
    }
  }

  /// An admin approves requests, so the plan can change without any action here.
  Future<void> _refresh() async {
    if (!mounted) return;
    ref.invalidate(plansProvider);
    ref.invalidate(billingOrdersProvider);
    ref.invalidate(billingOfferProvider);
    try {
      await ref.read(sessionProvider.notifier).reload();
    } on ApiException {
      // Keep the last known plan; an expired session is handled on its own.
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = ref.watch(meProvider);
    final manualBilling = AppConfig.manualBilling;
    final plans = manualBilling ? ref.watch(plansProvider) : null;
    final orders = manualBilling ? ref.watch(billingOrdersProvider) : null;

    return Scaffold(
      appBar: NasehAppBar(title: tr('الاشتراك', 'Subscription')),
      body: !manualBilling
          ? ListView(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 30),
              children: const [CurrentPlanCard()],
            )
          : plans!.when(
              loading: _loading,
              error: (error, _) => _loadError(),
              data: (availablePlans) => orders!.when(
                loading: _loading,
                error: (error, _) => _loadError(),
                data: (items) => _content(
                  plans: availablePlans,
                  orders: items,
                  subscription: me.subscription,
                  person:
                      me.user.name ??
                      me.user.email ??
                      me.user.phone ??
                      tr('حسابك', 'Your account'),
                ),
              ),
            ),
    );
  }

  Widget _loading() => Center(
    child: CircularProgressIndicator(color: context.tone(NasehColors.brand500)),
  );

  Widget _loadError() => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            tr(
              'مقدرناش نجيب بيانات الاشتراك. جرّب تاني.',
              'Could not load subscription details. Try again.',
            ),
            textAlign: TextAlign.center,
            style: NasehType.body,
          ),
          const SizedBox(height: 14),
          NasehButton(
            label: tr('جرّب تاني', 'Try again'),
            onPressed: () {
              ref.invalidate(plansProvider);
              ref.invalidate(billingOrdersProvider);
            },
          ),
        ],
      ),
    ),
  );

  Widget _content({
    required List<Plan> plans,
    required List<SubscriptionOrder> orders,
    required Subscription subscription,
    required String person,
  }) {
    final pending = orders
        .where((order) => order.status == SubscriptionOrderStatus.pending)
        .toList(growable: false);
    final newest = orders.firstOrNull;
    final rejected = newest?.status == SubscriptionOrderStatus.rejected
        ? newest
        : null;
    final history = orders
        .where(
          (order) =>
              order.status != SubscriptionOrderStatus.pending &&
              order.id != rejected?.id,
        )
        .toList(growable: false);

    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
        children: [
          for (final order in pending) ...[
            SubscriptionOrderCard(key: ValueKey(order.id), order: order),
            const SizedBox(height: 12),
          ],
          if (rejected != null) ...[
            SubscriptionOrderCard(
              order: rejected,
              onRetry: () => _buyAgain(plans, rejected, person),
            ),
            const SizedBox(height: 12),
          ],
          const CurrentPlanCard(),
          const SizedBox(height: 12),
          const BillingOfferCard(),
          if (_notice != null) ...[
            const SizedBox(height: 12),
            _Notice(text: _notice!),
          ],
          const SizedBox(height: 22),
          Text(tr('باقات ناصح', 'Naseh plans'), style: NasehType.h2),
          const SizedBox(height: 5),
          Text(
            tr(
              'ادفع بس لو عايز الذكاء الاصطناعي.',
              'Pay only if you want AI features.',
            ),
            style: NasehType.body.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          if (plans.isEmpty) ...[
            const SizedBox(height: 12),
            Text(
              tr(
                'مفيش باقات متاحة دلوقتي.',
                'No plans are available right now.',
              ),
            ),
          ],
          const SizedBox(height: 14),
          for (final plan in plans) ...[
            PlanOfferCard(
              key: ValueKey(plan.code),
              plan: plan,
              current: plan.code == subscription.planCode,
              locked: pending.isNotEmpty,
              onBuy: () =>
                  _openBuy(plan, person, hasPending: pending.isNotEmpty),
            ),
            const SizedBox(height: 12),
          ],
          const GiftCodeCard(),
          if (history.isNotEmpty) ...[
            const SizedBox(height: 22),
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              title: Text(
                '${tr('طلباتك السابقة', 'Previous requests')} (${history.length})',
                style: NasehType.h3,
              ),
              children: [
                for (final order in history) ...[
                  SubscriptionOrderCard(key: ValueKey(order.id), order: order),
                  const SizedBox(height: 12),
                ],
              ],
            ),
          ],
        ],
      ),
    );
  }

  void _buyAgain(List<Plan> plans, SubscriptionOrder order, String person) {
    final plan = plans.where((plan) => plan.code == order.planCode).firstOrNull;
    if (plan == null || soldTerms(plan).isEmpty) {
      setState(() {
        _notice = tr(
          'الباقة دي مش متاحة للشراء دلوقتي. اختار باقة تانية.',
          'This plan is not for sale right now. Choose another one.',
        );
      });
      return;
    }
    _openBuy(plan, person, hasPending: false);
  }

  Future<void> _openBuy(
    Plan plan,
    String person, {
    required bool hasPending,
  }) async {
    if (hasPending) {
      setState(() {
        _notice = tr(
          'عندك طلب مستني المراجعة. راجعه فوق.',
          'You have a request waiting for review. Check it above.',
        );
      });
      return;
    }
    setState(() => _notice = null);
    await showBuyPlanDialog(
      context,
      plan: plan,
      person: person,
      onPending: () {
        if (mounted) {
          setState(() {
            _notice = tr(
              'عندك طلب مستني المراجعة. راجعه فوق.',
              'You have a request waiting for review. Check it above.',
            );
          });
        }
      },
    );
    if (mounted) ref.invalidate(billingOrdersProvider);
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: context.tone(NasehColors.warning50),
      borderRadius: BorderRadius.circular(NasehRadius.sm),
    ),
    child: Text(text, style: NasehType.captionMedium),
  );
}
