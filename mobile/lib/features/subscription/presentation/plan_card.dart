import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/config/app_config.dart';
import '../../../core/format/format.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';

/// The user's current plan and the actions available for it.
class CurrentPlanCard extends ConsumerStatefulWidget {
  const CurrentPlanCard({super.key, this.showDetailsLink = false});

  final bool showDetailsLink;

  @override
  ConsumerState<CurrentPlanCard> createState() => _CurrentPlanCardState();
}

class _CurrentPlanCardState extends ConsumerState<CurrentPlanCard> {
  bool _busy = false;

  Future<void> _startTrial() async {
    setState(() => _busy = true);
    try {
      final subscription = await ref
          .read(subscriptionRepositoryProvider)
          .startTrial();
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
    final foreground = paid ? Colors.white : NasehPalette.of(context).ink;
    final muted = paid ? Colors.white70 : NasehPalette.of(context).muted;
    final end = subscription.currentPeriodEnd;

    final String status;
    if (!paid && subscription.trialAvailable) {
      status = tr(
        'أول 7 أيام ببلاش، ومفيش تجديد تلقائي.',
        'First 7 days free, no automatic renewal.',
      );
    } else if (!paid) {
      status = tr('الباقة المجانية.', 'The Free plan.');
    } else if (end == null) {
      status = '';
    } else if (subscription.isTrial) {
      status = tr(
        'التجربة بتخلص في ${formatDate(end)} · فاضل ${daysUntil(end)} أيام',
        'Trial ends on ${formatDate(end)} · ${daysUntil(end)} days left',
      );
    } else if (subscription.cancelAtPeriodEnd) {
      status = tr(
        'هترجع للمجاني في ${formatDate(end)}',
        'Returns to Free on ${formatDate(end)}',
      );
    } else {
      status = tr(
        'الباقة هتنتهي في ${formatDate(end)}',
        'Plan ends on ${formatDate(end)}',
      );
    }

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: paid
            ? NasehPalette.of(context).deep
            : NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(NasehShape.card),
        border: paid ? null : Border.all(color: NasehPalette.of(context).line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: paid
                      ? NasehColors.brand500
                      : context.tone(NasehColors.accent50),
                  borderRadius: BorderRadius.circular(NasehRadius.sm),
                ),
                child: Icon(
                  paid ? Icons.workspace_premium : Icons.auto_awesome,
                  color: paid ? Colors.white : NasehColors.warning500,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      tr('باقتك الحالية', 'Your current plan'),
                      style: NasehType.caption.copyWith(color: muted),
                    ),
                    Text(
                      localizedPlanName(
                        subscription.planName,
                        subscription.planNameEn,
                      ),
                      style: NasehType.h2.copyWith(color: foreground),
                    ),
                  ],
                ),
              ),
              if (subscription.isTrial)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 9,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: context.tone(NasehColors.accent50),
                    borderRadius: BorderRadius.circular(NasehRadius.sm),
                  ),
                  child: Text(
                    tr('تجربة', 'Trial'),
                    style: NasehType.captionMedium.copyWith(
                      color: context.tone(NasehColors.ink900),
                    ),
                  ),
                ),
            ],
          ),
          if (status.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(status, style: NasehType.body.copyWith(color: muted)),
          ],
          if (!paid &&
              subscription.trialAvailable &&
              AppConfig.manualBilling) ...[
            const SizedBox(height: 16),
            NasehButton(
              label: tr('ابدأ التجربة المجانية', 'Start the free trial'),
              variant: NasehButtonVariant.brand,
              loading: _busy,
              onPressed: _busy ? null : _startTrial,
            ),
          ],
          if (widget.showDetailsLink) ...[
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => context.push('/subscription'),
              style: TextButton.styleFrom(
                foregroundColor: paid
                    ? NasehColors.brand400
                    : context.tone(NasehColors.brand600),
                padding: EdgeInsets.zero,
              ),
              child: Text(tr('تفاصيل الاشتراك', 'Subscription details')),
            ),
          ],
        ],
      ),
    );
  }
}
