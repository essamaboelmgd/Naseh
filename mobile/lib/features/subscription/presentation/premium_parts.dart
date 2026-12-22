import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/session_controller.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';

/// What Premium includes, worded as in the design. Counts come from the plan.
List<String> premiumFeatures(PlanLimits limits) => [
  if (limits.aiQuestionsPerMonth == null) 'أسئلة غير محدودة لـ «اسأل ناصح»',
  if (limits.statementImport || limits.receiptScan)
    'استيراد كشوف الحساب والإيصالات',
  'الخطة المالية ودرجة الصحة',
  if (limits.familyMembers > 1)
    'العيلة لحد ${formatCount(limits.familyMembers)} أفراد وتقسيم الفواتير',
  'تنبيهات الدهب والبورصة',
];

class PremiumHeader extends StatelessWidget {
  const PremiumHeader({super.key, required this.onClose});

  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    const soft = Color(0xD9FFFFFF);
    return Column(
      children: [
        SizedBox(
          height: 100,
          child: Align(
            alignment: AlignmentDirectional.centerEnd,
            child: Semantics(
              button: true,
              label: 'إغلاق',
              child: GestureDetector(
                onTap: onClose,
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: NasehColors.ink900,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: const Center(
                    child: LucideIcon(
                      Lucide.close,
                      size: 20,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        const LogoMark(size: 72, onBrand: true),
        const SizedBox(height: 12),
        NasehText(
          'ناصح بريميوم',
          style: NasehType.h1.copyWith(color: Colors.white),
        ),
        const SizedBox(height: 12),
        NasehText(
          'خطة مالية كاملة، وتحليل ذكي بلا حدود.',
          style: NasehType.body.copyWith(color: soft),
        ),
      ],
    );
  }
}

class FeatureRow extends StatelessWidget {
  const FeatureRow(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 24,
          height: 24,
          decoration: const BoxDecoration(
            color: NasehColors.brand50,
            shape: BoxShape.circle,
          ),
          child: const Center(
            child: LucideIcon(
              Lucide.check,
              size: 14,
              color: NasehColors.brand500,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: NasehType.body.copyWith(color: NasehPalette.of(context).ink),
          ),
        ),
      ],
    );
  }
}

/// One price option. The selected one has the brand tint and border.
class PriceOption extends StatelessWidget {
  const PriceOption({
    super.key,
    required this.title,
    required this.price,
    required this.note,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final int price;
  final String note;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final whole = formatPiastres(price).replaceAll(' ج.م', '');
    final titleInk = selected
        ? NasehColors.ink900
        : NasehPalette.of(context).ink;
    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: selected
                ? NasehColors.brand50
                : NasehPalette.of(context).surface,
            borderRadius: BorderRadius.circular(NasehRadius.md),
            border: Border.all(
              color: selected
                  ? NasehColors.brand500
                  : NasehPalette.of(context).line,
              width: selected ? 2 : 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                title,
                style: NasehType.bodyStrong.copyWith(color: titleInk),
              ),
              const SizedBox(height: 4),
              Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    whole,
                    style: NasehType.numberL.copyWith(color: titleInk),
                  ),
                  const SizedBox(width: 4),
                  Padding(
                    padding: const EdgeInsets.only(bottom: 3),
                    child: NasehText(
                      'ج.م',
                      style: NasehType.captionMedium.copyWith(
                        color: NasehPalette.of(context).muted,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                note,
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The one action that fits the user's plan: start the trial, resume, or
/// show what the plan is doing.
class PremiumAction extends ConsumerStatefulWidget {
  const PremiumAction({super.key});

  @override
  ConsumerState<PremiumAction> createState() => _PremiumActionState();
}

class _PremiumActionState extends ConsumerState<PremiumAction> {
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
    final end = subscription.currentPeriodEnd;
    final caption = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );

    if (!paid) {
      return Column(
        children: [
          if (subscription.trialAvailable)
            NasehButton(
              label: 'جرّب 7 أيام ببلاش',
              loading: _busy,
              onPressed: () => _run((repo) => repo.startTrial()),
            ),
          const SizedBox(height: 14),
          NasehText(
            'الدفع أونلاين جاي قريب. لحد ما يشتغل، الترقية بتتم من خلال فريق ناصح.',
            textAlign: TextAlign.center,
            style: caption,
          ),
        ],
      );
    }

    final status = switch ((end, subscription.cancelAtPeriodEnd)) {
      (null, _) => 'انت على بريميوم.',
      (final date?, true) => 'هترجع للمجاني في ${formatDate(date)}',
      (final date?, false) when subscription.isTrial =>
        'التجربة بتخلص في ${formatDate(date)}',
      (final date?, false) => 'بيتجدد في ${formatDate(date)}',
    };
    return Column(
      children: [
        if (subscription.cancelAtPeriodEnd)
          NasehButton(
            label: 'كمّل الاشتراك',
            loading: _busy,
            onPressed: () => _run((repo) => repo.resume()),
          )
        else
          NasehButton(
            label: 'إلغاء التجديد',
            variant: NasehButtonVariant.secondary,
            loading: _busy,
            onPressed: () => _run((repo) => repo.cancel()),
          ),
        const SizedBox(height: 14),
        Text(status, textAlign: TextAlign.center, style: caption),
      ],
    );
  }
}
