import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../data/family_repository.dart';

const _avatarColors = [
  null,
  Color(0xFFDB2777),
  Color(0xFF7C3AED),
  NasehColors.teal500,
  NasehColors.info500,
];

List<FamilyMember> _orderedMembers(Family family) => [
  ...family.members.where((m) => m.owner),
  ...family.members.where((m) => !m.owner),
];

class _Avatar extends StatelessWidget {
  const _Avatar({
    required this.member,
    required this.index,
    this.size = 40,
    this.border = false,
  });
  final FamilyMember member;
  final int index;
  final double size;
  final bool border;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final fill = _avatarColors[index % _avatarColors.length];
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: fill ?? palette.ink,
        shape: BoxShape.circle,
        border: border ? Border.all(color: Colors.white, width: 2) : null,
      ),
      child: Text(
        member.name.trim().isEmpty
            ? tr('؟', '?')
            : member.name.trim().characters.first,
        style: (size == 32 ? NasehType.captionMedium : NasehType.h3).copyWith(
          color: fill == null ? palette.onInk : Colors.white,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class FamilyAvatarGroup extends StatelessWidget {
  const FamilyAvatarGroup({super.key, required this.members});
  final List<FamilyMember> members;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 32 + (members.length - 1) * 22,
    height: 32,
    child: Stack(
      children: [
        for (final (index, member) in members.indexed.toList().reversed)
          PositionedDirectional(
            start: index * 22.0,
            child: _Avatar(
              member: member,
              index: index,
              size: 32,
              border: true,
            ),
          ),
      ],
    ),
  );
}

class FamilyShareBar extends StatelessWidget {
  const FamilyShareBar({
    super.key,
    required this.fraction,
    this.height = 5,
    this.onGradient = false,
  });
  final double fraction;
  final double height;
  final bool onGradient;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(999),
    child: SizedBox(
      height: height,
      child: ColoredBox(
        color: onGradient
            ? const Color(0x40FFFFFF)
            : NasehPalette.of(context).soft,
        child: Align(
          alignment: AlignmentDirectional.centerStart,
          child: FractionallySizedBox(
            widthFactor: fraction.clamp(0.0, 1.0),
            heightFactor: 1,
            child: ColoredBox(
              color: onGradient ? Colors.white : NasehColors.brand500,
            ),
          ),
        ),
      ),
    ),
  );
}

class FamilyMembersPanel extends StatelessWidget {
  const FamilyMembersPanel({super.key, required this.family});
  final Family family;

  @override
  Widget build(BuildContext context) => NasehCard(
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
    child: Column(
      children: [
        for (final (index, member) in _orderedMembers(family).indexed)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Row(
              spacing: 12,
              children: [
                _Avatar(member: member, index: index),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(member.name, style: NasehType.bodyStrong),
                      Text(
                        member.owner
                            ? tr('مدير العيلة', 'Family manager')
                            : member.shareSpending
                            ? tr(
                                'عضو · بيشارك مصروفاته',
                                'Member · shares spending',
                              )
                            : tr(
                                'عضو · مصروفاته خاصة',
                                'Member · private spending',
                              ),
                        style: NasehType.caption.copyWith(
                          color: NasehPalette.of(context).muted,
                        ),
                      ),
                      if (member.shareSpending) ...[
                        const SizedBox(height: 4),
                        FamilyShareBar(fraction: member.sharePercent / 100),
                      ],
                    ],
                  ),
                ),
                if (member.shareSpending)
                  Text(
                    formatAmount(member.spent),
                    textDirection: TextDirection.ltr,
                    style: NasehType.bodyStrong,
                  ),
              ],
            ),
          ),
      ],
    ),
  );
}
