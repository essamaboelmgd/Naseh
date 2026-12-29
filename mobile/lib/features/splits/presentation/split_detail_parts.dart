import 'package:material_ui/material_ui.dart';
import '../../../core/localization/app_language.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../debts/presentation/debt_style.dart';
import '../../finance/data/split_models.dart';
import '../../finance/presentation/finance_widgets.dart';

/// F4: the bill, who it is split between, and the link to share.
class SplitTotalCard extends StatelessWidget {
  const SplitTotalCard({super.key, required this.split});

  final SplitDetail split;

  /// «شامل 12% خدمة», naming whichever of tax and service were added.
  String? get _included {
    final parts = [
      if (split.taxPercent > 0)
        tr(
          'ضريبة ${_percent(split.taxPercent)}%',
          'Tax ${_percent(split.taxPercent)}%',
        ),
      if (split.servicePercent > 0)
        tr(
          'خدمة ${_percent(split.servicePercent)}%',
          'Service ${_percent(split.servicePercent)}%',
        ),
    ];
    return parts.isEmpty
        ? null
        : tr('شامل ${parts.join(' و')}', 'Includes ${parts.join(' and ')}');
  }

  static String _percent(double value) =>
      value == value.roundToDouble() ? '${value.round()}' : '$value';

  @override
  Widget build(BuildContext context) {
    final included = _included;
    return NasehCard(
      padding: const EdgeInsets.all(18),
      radius: NasehShape.dialog,
      child: SizedBox(
        width: double.infinity,
        child: Column(
          children: [
            Text(
              split.title,
              textAlign: TextAlign.center,
              style: NasehType.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            const SizedBox(height: 6),
            MoneyText(
              split.total,
              currency: split.currency,
              gap: 6,
              style: NasehType.display,
            ),
            if (included != null) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: NasehPalette.of(context).soft,
                  borderRadius: BorderRadius.circular(NasehRadius.pill),
                ),
                child: Text(
                  included,
                  style: NasehType.micro.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class SplitParticipants extends StatelessWidget {
  const SplitParticipants({
    super.key,
    required this.split,
    required this.myName,
    required this.canSettle,
    required this.onSettle,
  });

  final SplitDetail split;
  final String? myName;
  final bool canSettle;
  final ValueChanged<SplitParticipant> onSettle;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      radius: NasehRadius.md,
      child: Column(
        children: [
          for (final participant in split.participants)
            _ParticipantRow(
              participant: participant,
              split: split,
              myName: myName,
              canSettle: canSettle,
              onSettle: () => onSettle(participant),
            ),
        ],
      ),
    );
  }
}

class _ParticipantRow extends StatelessWidget {
  const _ParticipantRow({
    required this.participant,
    required this.split,
    required this.myName,
    required this.canSettle,
    required this.onSettle,
  });

  final SplitParticipant participant;
  final SplitDetail split;
  final String? myName;
  final bool canSettle;
  final VoidCallback onSettle;

  @override
  Widget build(BuildContext context) {
    final me = participant.isMe;
    final (status, color) = _state(context);
    final settled = !me && participant.isSettled;
    final canMarkPaid = !me && !participant.isSettled && canSettle;
    return InkWell(
      onTap: canMarkPaid ? onSettle : null,
      child: Semantics(
        hint: canMarkPaid ? tr('سجّل إنه دفع', 'Mark as paid') : null,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 11),
          child: Row(
            children: [
              if (me)
                _MyAvatar(name: myName)
              else
                PersonAvatar(name: participant.name, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      me ? tr('انت', 'You') : participant.name,
                      style: NasehType.bodyStrong.copyWith(
                        color: NasehPalette.of(context).ink,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(text: status),
                          if (settled) ...[
                            const TextSpan(text: ' '),
                            WidgetSpan(
                              alignment: PlaceholderAlignment.middle,
                              child: LucideIcon(
                                Lucide.check,
                                size: 12,
                                color: color,
                              ),
                            ),
                          ],
                        ],
                      ),
                      style: NasehType.caption.copyWith(color: color),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              MoneyText(participant.share, currency: split.currency),
            ],
          ),
        ),
      ),
    );
  }

  (String, Color) _state(BuildContext context) {
    if (participant.isMe) {
      return (
        split.paidByMe
            ? tr('دفعت الفاتورة', 'You paid the bill')
            : tr('نصيبك', 'Your share'),
        NasehPalette.of(context).muted,
      );
    }
    if (participant.isSettled) {
      return (tr('دفعت', 'Paid'), context.tone(NasehColors.brand600));
    }
    if (participant.isClaimed) {
      return (
        tr('بيقول إنه دفع', 'Says they paid'),
        context.textTone(NasehColors.warning500),
      );
    }
    return (tr('لسه', 'Not yet'), NasehPalette.of(context).muted);
  }
}

class _MyAvatar extends StatelessWidget {
  const _MyAvatar({required this.name});

  final String? name;

  @override
  Widget build(BuildContext context) {
    final trimmed = name?.trim() ?? '';
    return Container(
      width: 40,
      height: 40,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: NasehPalette.of(context).ink,
        shape: BoxShape.circle,
      ),
      child: Text(
        trimmed.isEmpty ? 'أ' : String.fromCharCode(trimmed.runes.first),
        style: NasehType.h3.copyWith(color: NasehPalette.of(context).onInk),
      ),
    );
  }
}

/// The share link with a copy button. The scheme is left off the display.
class SplitLinkCard extends StatelessWidget {
  const SplitLinkCard({super.key, required this.url, required this.onCopy});

  final String url;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.brand50),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: [
          LucideIcon(
            Lucide.link,
            size: 20,
            color: context.tone(NasehColors.brand600),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Directionality(
                textDirection: TextDirection.ltr,
                child: Text(
                  url.replaceFirst(RegExp(r'^https?://'), ''),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.bodyStrong.copyWith(
                    color: context.tone(NasehColors.brand600),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          NasehButton(
            label: 'انسخ',
            size: NasehButtonSize.small,
            variant: NasehButtonVariant.soft,
            expand: false,
            onPressed: onCopy,
          ),
        ],
      ),
    );
  }
}
