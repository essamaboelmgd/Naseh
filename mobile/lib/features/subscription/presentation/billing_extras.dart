import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/billing_copy.dart';
import '../data/plan_copy.dart';
import '../data/subscription_repository.dart';

class BillingOfferCard extends ConsumerStatefulWidget {
  const BillingOfferCard({super.key});

  @override
  ConsumerState<BillingOfferCard> createState() => _BillingOfferCardState();
}

class _BillingOfferCardState extends ConsumerState<BillingOfferCard> {
  bool _busy = false;
  String? _error;

  Future<void> _claim(String id) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final subscription = await ref
          .read(subscriptionRepositoryProvider)
          .claimOffer(id);
      ref.read(sessionProvider.notifier).replaceSubscription(subscription);
      ref.invalidate(billingOfferProvider);
      ref.invalidate(plansProvider);
    } catch (error) {
      if (mounted) setState(() => _error = billingErrorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final offer = ref.watch(billingOfferProvider);
    return offer.when(
      loading: () => const SizedBox.shrink(),
      error: (error, _) => _RetryMessage(
        message: billingErrorMessage(error),
        onRetry: () => ref.invalidate(billingOfferProvider),
      ),
      data: (item) {
        if (item == null) return const SizedBox.shrink();
        return Card(
          color: context.tone(NasehColors.brand50),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NasehShape.card),
            side: BorderSide(color: context.tone(NasehColors.brand500)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  tr('عرض ليك', 'An offer for you'),
                  style: NasehType.captionMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  localizedPlanName(item.planName, item.planNameEn),
                  style: NasehType.h3,
                ),
                const SizedBox(height: 6),
                Text(item.message, style: NasehType.body),
                const SizedBox(height: 8),
                Text(
                  '${daysWord(item.days)} · ${tr('العرض متاح لحد', 'Available until')} ${formatDate(item.endsAt)}',
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error!,
                    style: NasehType.captionMedium.copyWith(
                      color: context.tone(NasehColors.danger600),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                NasehButton(
                  label: tr('خد العرض', 'Claim offer'),
                  loading: _busy,
                  onPressed: _busy ? null : () => _claim(item.id),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class GiftCodeCard extends ConsumerStatefulWidget {
  const GiftCodeCard({super.key});

  @override
  ConsumerState<GiftCodeCard> createState() => _GiftCodeCardState();
}

class _GiftCodeCardState extends ConsumerState<GiftCodeCard> {
  final _controller = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _redeemed = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _redeem() async {
    final code = _controller.text.trim();
    if (code.isEmpty || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
      _redeemed = false;
    });
    try {
      final subscription = await ref
          .read(subscriptionRepositoryProvider)
          .redeemGiftCode(code);
      ref.read(sessionProvider.notifier).replaceSubscription(subscription);
      ref.invalidate(plansProvider);
      ref.invalidate(billingOrdersProvider);
      if (mounted) setState(() => _redeemed = true);
    } catch (error) {
      if (mounted) setState(() => _error = billingErrorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Card(
    color: NasehPalette.of(context).surface,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(NasehShape.card),
      side: BorderSide(color: NasehPalette.of(context).line),
    ),
    child: Padding(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            tr('معاك كوبون هدية؟', 'Have a gift code?'),
            style: NasehType.h3,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _controller,
            enabled: !_busy,
            maxLength: 32,
            textDirection: TextDirection.ltr,
            textCapitalization: TextCapitalization.characters,
            autocorrect: false,
            decoration: InputDecoration(
              labelText: tr('كود الهدية', 'Gift code'),
              counterText: '',
            ),
            onChanged: (_) => setState(() {
              _error = null;
              _redeemed = false;
            }),
            onSubmitted: (_) => _redeem(),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(
              _error!,
              style: NasehType.captionMedium.copyWith(
                color: context.tone(NasehColors.danger600),
              ),
            ),
          ],
          if (_redeemed) ...[
            const SizedBox(height: 8),
            Text(
              tr('الهدية اتفعّلت', 'Gift applied'),
              style: NasehType.captionMedium.copyWith(
                color: context.tone(NasehColors.brand600),
              ),
            ),
          ],
          const SizedBox(height: 12),
          NasehButton(
            label: tr('فعّل الهدية', 'Apply gift'),
            variant: NasehButtonVariant.secondary,
            loading: _busy,
            onPressed: _controller.text.trim().isEmpty || _busy
                ? null
                : _redeem,
          ),
        ],
      ),
    ),
  );
}

class _RetryMessage extends StatelessWidget {
  const _RetryMessage({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(message, style: NasehType.body),
      const SizedBox(height: 8),
      TextButton(onPressed: onRetry, child: Text(tr('جرّب تاني', 'Try again'))),
    ],
  );
}
