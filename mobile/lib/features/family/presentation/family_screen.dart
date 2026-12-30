import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../data/family_repository.dart';
import 'family_invite_status.dart';
import 'family_members.dart';
import 'family_sheets.dart';
import '../../../core/localization/app_language.dart';

class FamilyScreen extends ConsumerWidget {
  const FamilyScreen({super.key, this.clock = DateTime.now});

  final DateTime Function() clock;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(familyProvider);
    final family = state.value;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(familyProvider);
                await ref
                    .read(familyProvider.future)
                    .then<void>((_) {}, onError: (Object _) {});
              },
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 120),
                children: [
                  PageHeader(
                    title: family?.name ?? tr('العيلة', 'Family'),
                    actions: [
                      NasehIconButton(
                        icon: family == null || family.owner
                            ? Lucide.plus
                            : Lucide.settings,
                        tooltip: family == null
                            ? tr('إضافة عيلة', 'Add family')
                            : tr('إدارة العيلة', 'Manage family'),
                        style: NasehIconStyle.ink,
                        onPressed: state.isLoading || state.hasError
                            ? null
                            : () => family == null
                                  ? showFamilyEditor(
                                      context,
                                      FamilyEditMode.create,
                                    )
                                  : showFamilyManagement(context),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  if (state.isLoading)
                    const AsyncBody(error: null)
                  else if (state.hasError)
                    AsyncBody(
                      error: errorMessage(state.error!),
                      onRetry: () => ref.invalidate(familyProvider),
                    )
                  else if (family == null)
                    _NoFamily()
                  else ...[
                    _BudgetCard(family: family, now: clock()),
                    const SizedBox(height: 14),
                    SectionHeader(
                      title: 'مين صرف كام',
                      action: 'الشهر ده',
                      onTap: () => showFamilyExpenses(context, family),
                    ),
                    const SizedBox(height: 10),
                    FamilyMembersPanel(family: family),
                    const SizedBox(height: 14),
                    _FamilyBanner(family: family),
                    if (family.owner && family.inviteExpiresAt != null)
                      FamilyInviteStatus(expiresAt: family.inviteExpiresAt!),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NoFamily extends StatelessWidget {
  @override
  Widget build(BuildContext context) => EmptyState(
    icon: Lucide.users,
    title: 'ميزانية العيلة',
    body:
        'اعمل ميزانية مشتركة أو انضم لعيلة بكود الدعوة. مشاركة المصروفات بتكون باختيارك.',
    action: Column(
      children: [
        NasehButton(
          label: 'اعمل عيلة',
          onPressed: () => showFamilyEditor(context, FamilyEditMode.create),
        ),
        const SizedBox(height: 8),
        NasehButton(
          label: 'انضم بكود',
          variant: NasehButtonVariant.secondary,
          onPressed: () => showFamilyEditor(context, FamilyEditMode.join),
        ),
      ],
    ),
  );
}

class _BudgetCard extends StatelessWidget {
  const _BudgetCard({required this.family, required this.now});
  final Family family;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final sharing = family.members.where((m) => m.shareSpending).toList();
    return BrandGradientBox(
      angle: 145,
      radius: BorderRadius.circular(NasehShape.dialog),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: NasehText(
                  'ميزانية البيت المشتركة',
                  style: NasehType.body.copyWith(
                    color: const Color(0xD9FFFFFF),
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: const Color(0x33FFFFFF),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  formatPattern('MMMM', now),
                  style: NasehType.captionMedium.copyWith(color: Colors.white),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.end,
            spacing: 8,
            children: [
              Text(
                formatAmount(family.spent),
                textDirection: TextDirection.ltr,
                style: NasehType.numberXl.copyWith(color: Colors.white),
              ),
              Text(
                tr(
                  'من ${formatMoney(family.budget, currency: family.currency)}',
                  'of ${formatMoney(family.budget, currency: family.currency)}',
                ),
                style: NasehType.bodyStrong.copyWith(
                  color: const Color(0xD9FFFFFF),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          FamilyShareBar(
            fraction: family.percent / 100,
            height: 10,
            onGradient: true,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              if (sharing.isNotEmpty)
                FamilyAvatarGroup(members: sharing.take(4).toList()),
              if (sharing.isNotEmpty) const SizedBox(width: 8),
              Expanded(
                child: Text(
                  sharing.isEmpty
                      ? tr('مفيش مشاركة مصروفات لسه', 'No shared spending yet')
                      : tr(
                          '${sharing.length} أعضاء بيصرفوا منها',
                          'Members spending from it: ${sharing.length}',
                        ),
                  style: NasehType.captionMedium.copyWith(
                    color: const Color(0xD9FFFFFF),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FamilyBanner extends StatelessWidget {
  const _FamilyBanner({required this.family});
  final Family family;

  @override
  Widget build(BuildContext context) => NasehCard(
    color: context.tone(NasehColors.accent50),
    bordered: false,
    padding: const EdgeInsets.all(16),
    child: Row(
      spacing: 10,
      children: [
        const LucideIcon(Lucide.link, size: 20),
        Expanded(
          child: Text(
            family.owner
                ? tr(
                    'ادعي حد بكود. كل واحد يشوف بس اللي انت سامحله بيه.',
                    'Invite someone with a code. Each person only sees what you allow.',
                  )
                : tr(
                    'اختار بنفسك إذا كنت عايز تشارك مصروفاتك مع العيلة.',
                    'Choose whether to share your spending with the family.',
                  ),
            style: NasehType.caption,
          ),
        ),
        NasehButton(
          label: family.owner
              ? tr('ادعي', 'Invite')
              : tr('الخصوصية', 'Privacy'),
          size: NasehButtonSize.small,
          expand: false,
          onPressed: () => family.owner
              ? showFamilyInvite(context)
              : showFamilyManagement(context),
        ),
      ],
    ),
  );
}
