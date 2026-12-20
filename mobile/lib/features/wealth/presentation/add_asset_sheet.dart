import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/wealth_models.dart';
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
};

/// Picks what kind of asset to add (unless [kind] is given), then opens its form.
Future<Holding?> showAddAssetSheet(
  BuildContext context, {
  HoldingKind? kind,
}) async {
  final picked =
      kind ??
      await showModalBottomSheet<HoldingKind>(
        context: context,
        useRootNavigator: true,
        useSafeArea: true,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (_) => const _KindPicker(),
      );
  if (picked == null || !context.mounted) return null;
  return showHoldingFormSheet(context, kind: picked);
}

class _KindPicker extends StatelessWidget {
  const _KindPicker();

  @override
  Widget build(BuildContext context) {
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
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
            children: [
              for (final kind in HoldingKind.values)
                InkWell(
                  onTap: () => Navigator.pop(context, kind),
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
                              Text(
                                holdingKindLabels[kind]!,
                                style: NasehType.bodyStrong,
                              ),
                              Text(
                                _kindHelp[kind]!,
                                style: NasehType.caption.copyWith(
                                  color: NasehPalette.of(context).muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        LucideIcon(
                          Lucide.chevronLeft,
                          size: 18,
                          color: NasehPalette.of(context).subtle,
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
