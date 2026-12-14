import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';

/// The user's current plan, with the one action that makes sense for it.
class CurrentPlanCard extends ConsumerStatefulWidget {
  const CurrentPlanCard({super.key, this.showDetailsLink = false});

  final bool showDetailsLink;

  @override
  ConsumerState<CurrentPlanCard> createState() => _CurrentPlanCardState();
}

class _CurrentPlanCardState extends ConsumerState<CurrentPlanCard> {
  bool _busy = false;

  Future<void> _run(
    Future<Subscription> Function(SubscriptionRepository repo) action,
  ) async {
    setState(() => _busy = true);
    try {
      final subscription = await action(
        ref.read(subscriptionRepositoryProvider),
      );
      ref.read(sessionProvider.notifier).replaceSubscription(subscription);
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final subscription = ref.watch(meProvider).subscription;
    final paid = subscription.planCode != PlanCode.free;
    final foreground = paid ? Colors.white : NasehColors.ink900;
    final muted = paid ? Colors.white70 : NasehColors.ink600;
    final end = subscription.currentPeriodEnd;

    final String status;
    if (!paid) {
      status = subscription.trialAvailable
          ? 'جرّب بريميوم 7 أيام ببلاش. مش محتاج كارت.'
          : 'الخطة المجانية.';
    } else if (end == null) {
      status = '';
    } else if (subscription.isTrial) {
      status =
          'التجربة بتخلص في ${formatDate(end)} · فاضل ${daysUntil(end)} أيام';
    } else if (subscription.cancelAtPeriodEnd) {
      status = 'هترجع للمجاني في ${formatDate(end)}';
    } else {
      status = 'بيتجدد في ${formatDate(end)}';
    }

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: paid ? NasehColors.ink900 : NasehColors.bgSurface,
        borderRadius: BorderRadius.circular(NasehRadius.lg),
        border: paid ? null : Border.all(color: NasehColors.lineDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: paid ? NasehColors.brand500 : NasehColors.accent50,
                  borderRadius: BorderRadius.circular(NasehRadius.sm),
                ),
                child: Icon(
                  paid ? Icons.workspace_premium : Icons.auto_awesome_outlined,
                  color: paid ? Colors.white : NasehColors.warning500,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'خطتك الحالية',
                      style: NasehTextStyles.caption.copyWith(color: muted),
                    ),
                    Text(
                      planNames[subscription.planCode]!,
                      style: NasehTextStyles.h2.copyWith(color: foreground),
                    ),
                  ],
                ),
              ),
              if (subscription.isTrial) const _Pill('تجربة'),
            ],
          ),
          if (status.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(status, style: NasehTextStyles.body.copyWith(color: muted)),
          ],
          const SizedBox(height: 16),
          if (!paid && subscription.trialAvailable)
            NasehButton(
              label: 'ابدأ التجربة المجانية',
              variant: NasehButtonVariant.brand,
              loading: _busy,
              onPressed: () => _run((repo) => repo.startTrial()),
            )
          else if (paid && subscription.cancelAtPeriodEnd)
            NasehButton(
              label: 'كمّل الاشتراك',
              variant: NasehButtonVariant.brand,
              loading: _busy,
              onPressed: () => _run((repo) => repo.resume()),
            )
          else if (paid && !widget.showDetailsLink)
            NasehButton(
              label: 'إلغاء التجديد',
              variant: NasehButtonVariant.danger,
              loading: _busy,
              expand: false,
              onPressed: () => _run((repo) => repo.cancel()),
            ),
          if (widget.showDetailsLink)
            TextButton(
              onPressed: () => context.push('/subscription'),
              style: TextButton.styleFrom(
                foregroundColor: paid
                    ? NasehColors.brand400
                    : NasehColors.brand600,
                padding: EdgeInsets.zero,
              ),
              child: const Text('تفاصيل الاشتراك'),
            ),
        ],
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: NasehColors.accent50,
      borderRadius: BorderRadius.circular(NasehRadius.pill),
    ),
    child: Text(
      label,
      style: NasehTextStyles.micro.copyWith(color: NasehColors.ink900),
    ),
  );
}
