import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/data/finance_models.dart';

const _quickTypes = <(TransactionType?, String, LucideIconData?)>[
  (null, 'الكل', null),
  (TransactionType.expense, 'مصروف', Lucide.arrowUp),
  (TransactionType.income, 'دخل', Lucide.arrowDown),
  (TransactionType.transfer, 'تحويل', Lucide.swap),
];

class TransactionSearchField extends StatelessWidget {
  const TransactionSearchField({super.key, required this.onChanged});

  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    OutlineInputBorder border(Color color) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(NasehShape.field),
      borderSide: BorderSide(color: color),
    );
    return SizedBox(
      height: 48,
      child: TextField(
        onChanged: onChanged,
        textInputAction: TextInputAction.search,
        style: NasehType.body,
        decoration: InputDecoration(
          hintText: nasehTranslate(context, 'دوّر بالتاجر، الفئة أو المبلغ'),
          fillColor: NasehPalette.of(context).surface,
          contentPadding: EdgeInsets.zero,
          enabledBorder: border(NasehPalette.of(context).line),
          focusedBorder: border(NasehColors.brand500),
          prefixIcon: Padding(
            padding: const EdgeInsetsDirectional.only(start: 17, end: 10),
            child: LucideIcon(
              Lucide.search,
              color: NasehPalette.of(context).subtle,
            ),
          ),
          prefixIconConstraints: const BoxConstraints(),
        ),
      ),
    );
  }
}

class TypeChips extends StatelessWidget {
  const TypeChips({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final TransactionType? selected;
  final ValueChanged<TransactionType?> onSelected;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          spacing: 8,
          children: [
            for (final (type, label, icon) in _quickTypes)
              NasehChip(
                label: label,
                icon: icon,
                selected: type == selected,
                onTap: () => onSelected(type),
              ),
          ],
        ),
      ),
    );
  }
}

/// Every type the list can be narrowed to, including the ones with no chip.
/// Returns null when dismissed.
Future<({TransactionType? type})?> showTypeFilter(
  BuildContext context,
  TransactionType? selected,
) {
  const options = <(TransactionType?, String)>[
    (null, 'الكل'),
    (TransactionType.expense, 'مصروفات'),
    (TransactionType.income, 'دخل'),
    (TransactionType.transfer, 'تحويلات'),
    (TransactionType.refund, 'استرجاع'),
  ];
  return showModalBottomSheet<({TransactionType? type})>(
    context: context,
    useRootNavigator: true,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: SizedBox(
          width: double.infinity,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 16,
            children: [
              SheetHeader(
                title: 'نوع العملية',
                padding: EdgeInsets.zero,
                onClose: () => Navigator.pop(context),
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (type, label) in options)
                    NasehChip(
                      label: label,
                      selected: type == selected,
                      onTap: () => Navigator.pop(context, (type: type)),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Income, spending and net of what the list is showing, as the API totals them.
class TotalsTiles extends StatelessWidget {
  const TotalsTiles({super.key, required this.totals, this.filtered = false});

  final Totals totals;

  /// Whether the list is narrowed by a search, a type or dates.
  final bool filtered;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        NasehText(
          filtered ? 'إجمالي النتايج اللي قدامك' : 'إجمالي كل عملياتك',
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
        Row(
          spacing: 10,
          children: [
            _tile(context, 'دخل', formatAmount(totals.income)),
            _tile(context, 'صرف', formatAmount(totals.spending)),
            _tile(
              context,
              'صافي',
              formatSigned(totals.net),
              color: totals.net > 0
                  ? context.tone(NasehColors.brand600)
                  : NasehPalette.of(context).ink,
            ),
          ],
        ),
      ],
    );
  }

  Widget _tile(
    BuildContext context,
    String label,
    String value, {
    Color? color,
  }) {
    return Expanded(
      child: NasehCard(
        radius: NasehShape.tile,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: SizedBox(
          width: double.infinity,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NasehText(
                label,
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  value,
                  style: NasehType.numberM.copyWith(
                    color: color ?? NasehPalette.of(context).ink,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
