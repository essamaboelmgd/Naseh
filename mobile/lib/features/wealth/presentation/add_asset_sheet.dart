import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/investment_type_models.dart';
import '../../finance/data/wealth_models.dart';
import '../application/investment_types_provider.dart';
import 'holding_form_sheet.dart';
import 'wealth_style.dart';
import 'wealth_widgets.dart';

const _kindHelp = {
  HoldingKind.gold: 'جرامات أو جنيهات دهب بالعيار',
  HoldingKind.stock: 'أسهم البورصة المصرية',
  HoldingKind.certificate: 'شهادة بنك بعائد ثابت',
  HoldingKind.crypto: 'بيتكوين وغيرها',
  HoldingKind.realEstate: 'شقة أو أرض أو محل',
  HoldingKind.other: 'عربية أو أي حاجة تملكها',
  HoldingKind.fund: 'صندوق استثمار بقيمة محدثة يدويًا',
  HoldingKind.yieldProduct: 'فلوس على منصة بعائد يومي أو شهري',
};

const _groupTitles = {
  HoldingKind.gold: 'دهب',
  HoldingKind.stock: 'أسهم',
  HoldingKind.fund: 'صناديق',
  HoldingKind.certificate: 'شهادات وودايع',
  HoldingKind.yieldProduct: 'منتجات بعائد من المنصات',
  HoldingKind.crypto: 'كريبتو',
  HoldingKind.realEstate: 'عقار',
  HoldingKind.other: 'أصول تانية',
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
                if (kindTypes.isEmpty)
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
  final VoidCallback onTap;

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
                      : Text(title, style: NasehType.bodyStrong),
                  NasehText(
                    subtitle,
                    style: NasehType.caption.copyWith(color: palette.muted),
                  ),
                ],
              ),
            ),
            LucideIcon(Lucide.chevronLeft, size: 18, color: palette.subtle),
          ],
        ),
      ),
    );
  }
}
