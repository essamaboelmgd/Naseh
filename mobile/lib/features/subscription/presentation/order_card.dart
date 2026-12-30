import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/billing_copy.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';

class SubscriptionOrderCard extends ConsumerStatefulWidget {
  const SubscriptionOrderCard({super.key, required this.order, this.onRetry});

  final SubscriptionOrder order;
  final VoidCallback? onRetry;

  @override
  ConsumerState<SubscriptionOrderCard> createState() =>
      _SubscriptionOrderCardState();
}

class _SubscriptionOrderCardState extends ConsumerState<SubscriptionOrderCard> {
  bool _busy = false;

  Future<void> _cancel() async {
    final approved = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(tr('تأكيد إلغاء الطلب', 'Cancel this request?')),
        content: Text(
          tr(
            'تقدر تبعت طلب جديد بعد ما تلغي الطلب ده.',
            'You can send another request after canceling this one.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(tr('ارجع', 'Go back')),
          ),
          FilledButton.tonal(
            onPressed: () => Navigator.pop(context, true),
            child: Text(tr('أكّد الإلغاء', 'Confirm cancellation')),
          ),
        ],
      ),
    );
    if (approved != true || !mounted) return;

    setState(() => _busy = true);
    try {
      await ref
          .read(subscriptionRepositoryProvider)
          .cancelOrder(widget.order.id);
      ref.invalidate(billingOrdersProvider);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(billingErrorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = widget.order;
    final status = _status(order.status);
    final palette = NasehPalette.of(context);
    final details = <(String, String?)>[
      (tr('كود الخصم', 'Promo code'), order.promoCode),
      (tr('طريقة الدفع', 'Payment method'), order.method),
      (
        tr(
          'الرقم أو الاسم اللي حوّلت منه',
          'Name or number used for the transfer',
        ),
        order.reference,
      ),
      (tr('ملاحظة', 'Note'), order.note),
    ];

    return Card(
      color: palette.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NasehShape.card),
        side: BorderSide(color: palette.line),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        localizedPlanName(order.planName, order.planNameEn),
                        style: NasehType.h3.copyWith(color: palette.ink),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${daysWord(order.days)} · ${formatDate(order.createdAt)}',
                        style: NasehType.caption.copyWith(color: palette.muted),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                _StatusBadge(label: status.$1, color: status.$2),
              ],
            ),
            const SizedBox(height: 12),
            Text(formatMoney(order.amount), style: NasehType.numberM),
            if (order.reviewNote case final reason?
                when reason.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                tr('سبب المراجعة', 'Review note'),
                style: NasehType.captionMedium.copyWith(color: palette.muted),
              ),
              const SizedBox(height: 3),
              Text(reason, style: NasehType.body),
            ],
            for (final (label, value) in details)
              if (value != null && value.isNotEmpty) ...[
                const SizedBox(height: 9),
                Text(
                  label,
                  style: NasehType.caption.copyWith(color: palette.muted),
                ),
                const SizedBox(height: 2),
                Text(value, style: NasehType.body),
              ],
            if (widget.onRetry case final onRetry?) ...[
              const SizedBox(height: 14),
              NasehButton(
                label: tr('ابعت طلب تاني', 'Send another request'),
                variant: NasehButtonVariant.secondary,
                size: NasehButtonSize.medium,
                expand: false,
                onPressed: onRetry,
              ),
            ],
            if (order.status == SubscriptionOrderStatus.pending) ...[
              const SizedBox(height: 14),
              NasehButton(
                label: tr('الغي الطلب', 'Cancel request'),
                variant: NasehButtonVariant.danger,
                size: NasehButtonSize.medium,
                expand: false,
                loading: _busy,
                onPressed: _busy ? null : _cancel,
              ),
            ],
          ],
        ),
      ),
    );
  }

  (String, Color) _status(SubscriptionOrderStatus status) {
    final palette = NasehPalette.of(context);
    return switch (status) {
      SubscriptionOrderStatus.pending => (
        tr('مستني المراجعة', 'Waiting for review'),
        context.tone(NasehColors.warning50),
      ),
      SubscriptionOrderStatus.approved => (
        tr('اتقبل', 'Approved'),
        context.tone(NasehColors.brand50),
      ),
      SubscriptionOrderStatus.rejected => (
        tr('مرفوض', 'Rejected'),
        context.tone(NasehColors.danger50),
      ),
      SubscriptionOrderStatus.canceled => (
        tr('اتلغى', 'Canceled'),
        palette.line,
      ),
      SubscriptionOrderStatus.refunded => (
        tr('المبلغ اترجع', 'Refunded'),
        palette.line,
      ),
    };
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
    decoration: BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(NasehRadius.sm),
    ),
    child: Text(label, style: NasehType.captionMedium),
  );
}
