import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/status_pill.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';
import '../../../core/localization/app_language.dart';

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
    final foreground = paid ? Colors.white : NasehPalette.of(context).ink;
    final muted = paid ? Colors.white70 : NasehPalette.of(context).muted;
    final end = subscription.currentPeriodEnd;

    final String status;
    if (!paid) {
      status = subscription.trialAvailable
          ? tr(
              'جرّب بريميوم 7 أيام ببلاش. مش محتاج كارت.',
              'Try Premium free for 7 days. No card needed.',
            )
          : tr('الخطة المجانية.', 'The free plan.');
    } else if (end == null) {
      status = '';
    } else if (subscription.isTrial) {
      status = tr(
        'التجربة بتخلص في ${formatDate(end)} · فاضل ${daysUntil(end)} أيام',
        'Trial ends on ${formatDate(end)} · days left: ${daysUntil(end)}',
      );
    } else if (subscription.cancelAtPeriodEnd) {
      status = tr(
        'هترجع للمجاني في ${formatDate(end)}',
        'Goes back to Free on ${formatDate(end)}',
      );
    } else {
      status = tr(
        'بيتجدد في ${formatDate(end)}',
        'Renews on ${formatDate(end)}',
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
                child: LucideIcon(
                  paid ? Lucide.crown : Lucide.spark,
                  color: paid ? Colors.white : NasehColors.warning500,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NasehText(
                      'خطتك الحالية',
                      style: NasehType.caption.copyWith(color: muted),
                    ),
                    Text(
                      planNames[subscription.planCode]!,
                      style: NasehType.h2.copyWith(color: foreground),
                    ),
                  ],
                ),
              ),
              if (subscription.isTrial)
                StatusPill(
                  label: 'تجربة',
                  color: context.tone(NasehColors.ink900),
                  background: context.tone(NasehColors.accent50),
                ),
            ],
          ),
          if (status.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(status, style: NasehType.body.copyWith(color: muted)),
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
                    : context.tone(NasehColors.brand600),
                padding: EdgeInsets.zero,
              ),
              child: const NasehText('تفاصيل الاشتراك'),
            ),
        ],
      ),
    );
  }
}
