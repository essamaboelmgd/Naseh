import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/investment_type_models.dart';
import '../../finance/data/wealth_models.dart';
import '../../waitlist/application/launch_provider.dart';
import '../application/investment_types_provider.dart';
import 'holding_form_sheet.dart';
import 'wealth_style.dart';
import 'wealth_widgets.dart';
import '../../../core/localization/app_language.dart';

Map<HoldingKind, String> get _kindHelp => {
  HoldingKind.gold: tr(
    'جرامات أو جنيهات دهب بالعيار',
    'Grams or gold pounds by karat',
  ),
  HoldingKind.stock: tr('أسهم البورصة المصرية', 'Egyptian Exchange stocks'),
  HoldingKind.certificate: tr(
    'شهادة بنك بعائد ثابت',
    'Bank certificate with a fixed return',
  ),
  HoldingKind.crypto: tr('بيتكوين وغيرها', 'Bitcoin and others'),
  HoldingKind.realEstate: tr(
    'شقة أو أرض أو محل',
    'An apartment, land or a shop',
  ),
  HoldingKind.other: tr('عربية أو أي حاجة تملكها', 'A car or anything you own'),
  HoldingKind.fund: tr(
    'صندوق استثمار بقيمة محدثة يدويًا',
    'Investment fund valued by hand',
  ),
  HoldingKind.yieldProduct: tr(
    'فلوس على منصة بعائد يومي أو شهري',
    'Money on a platform earning daily or monthly',
  ),
};

Map<HoldingKind, String> get _groupTitles => {
  HoldingKind.gold: tr('دهب', 'Gold'),
  HoldingKind.stock: tr('أسهم', 'Stocks'),
  HoldingKind.fund: tr('صناديق', 'Funds'),
  HoldingKind.certificate: tr('شهادات وودايع', 'Certificates and deposits'),
  HoldingKind.yieldProduct: tr(
    'منتجات بعائد من المنصات',
    'Platform yield products',
  ),
  HoldingKind.crypto: tr('كريبتو', 'Crypto'),
  HoldingKind.realEstate: tr('عقار', 'Real estate'),
  HoldingKind.other: tr('أصول تانية', 'Other assets'),
};

/// What the first step picked: a kind, and the catalogue entry when any.
typedef AssetChoice = ({HoldingKind kind, InvestmentType? type});

/// Step one picks what was bought from the investment catalogue, grouped by
/// kind (unless [kind] is given); step two opens only that kind's fields.
/// [today] fixes the default start date, for tests.
Future<Holding?> showAddAssetSheet(
  BuildContext context, {
  HoldingKind? kind,
  DateTime? today,
}) async {
  final AssetChoice? picked = kind != null
      ? (kind: kind, type: null)
      : await showModalBottomSheet<AssetChoice>(
          context: context,
          useRootNavigator: true,
          useSafeArea: true,
          isScrollControlled: true,
          showDragHandle: true,
          builder: (_) => const InvestmentTypePicker(),
        );
  if (picked == null || !context.mounted) return null;
  return showHoldingFormSheet(
    context,
    kind: picked.kind,
    type: picked.type,
    today: today,
  );
}

/// Every kind with its catalogue entries under it. A kind with no entries, or
/// a catalogue that failed to load, still offers the kind itself.
class InvestmentTypePicker extends ConsumerWidget {
  const InvestmentTypePicker({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final types = ref.watch(investmentTypesProvider).value ?? const [];
    final stocksOpen = ref.watch(stocksOpenProvider).value ?? false;
    final english = Localizations.localeOf(context).languageCode == 'en';
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SheetHeader(
          title: 'إيه اللي اشتريته؟',
          onClose: () => Navigator.pop(context),
        ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 28),
            children: [
              for (final (kind, kindTypes) in groupInvestmentTypes(types))
                if (kind == HoldingKind.stock && !stocksOpen)
                  _ChoiceTile(
                    kind: kind,
                    title: holdingKindLabels[kind]!,
                    subtitle: _kindHelp[kind]!,
                    onTap: null,
                  )
                else if (kindTypes.isEmpty)
                  _ChoiceTile(
                    kind: kind,
                    title: holdingKindLabels[kind]!,
                    subtitle: _kindHelp[kind]!,
                    onTap: () =>
                        Navigator.pop(context, (kind: kind, type: null)),
                  )
                else ...[
                  _GroupTitle(_groupTitles[kind]!),
                  for (final type in kindTypes)
                    _ChoiceTile(
                      kind: kind,
                      title: type.name(english: english),
                      subtitle: _typeHelp(context, type),
                      translate: false,
                      onTap: () =>
                          Navigator.pop(context, (kind: kind, type: type)),
                    ),
                  _ChoiceTile(
                    kind: kind,
                    title: 'نوع تاني',
                    subtitle: _kindHelp[kind]!,
                    onTap: () =>
                        Navigator.pop(context, (kind: kind, type: null)),
                  ),
                ],
            ],
          ),
        ),
      ],
    );
  }

  static String _typeHelp(BuildContext context, InvestmentType type) {
    final rate = type.defaultAnnualRateBp;
    final payouts = type.payoutOptions;
    return [
      if (rate != null) '${nasehTranslate(context, 'عائد')} ${formatBp(rate)}%',
      if (payouts.length == 1)
        nasehTranslate(context, payoutLabels[payouts.single]!),
      if (rate == null && payouts.length != 1)
        nasehTranslate(context, _kindHelp[type.kind]!),
    ].join(' · ');
  }
}

class _GroupTitle extends StatelessWidget {
  const _GroupTitle(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 14, bottom: 4),
    child: NasehText(
      text,
      style: NasehType.caption.copyWith(
        color: NasehPalette.of(context).muted,
        fontWeight: FontWeight.w600,
      ),
    ),
  );
}

class _ChoiceTile extends StatelessWidget {
  const _ChoiceTile({
    required this.kind,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.translate = true,
  });

  final HoldingKind kind;
  final String title;
  final String subtitle;

  /// Null for a kind that is not open yet.
  final VoidCallback? onTap;

  /// Catalogue names are already in the reader's language.
  final bool translate;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(NasehShape.tile),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          spacing: 12,
          children: [
            AssetBadge(holdingStyle(kind)),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  translate
                      ? NasehText(title, style: NasehType.bodyStrong)
                      : NasehText(title, style: NasehType.bodyStrong),
                  NasehText(
                    subtitle,
                    style: NasehType.caption.copyWith(color: palette.muted),
                  ),
                ],
              ),
            ),
            if (onTap == null)
              StatusPill(
                label: tr('قريبًا', 'Coming soon'),
                color: NasehColors.violet600,
                background: NasehColors.violet50,
              )
            else
              LucideIcon(
                forwardChevron(context),
                size: 18,
                color: palette.subtle,
              ),
          ],
        ),
      ),
    );
  }
}
