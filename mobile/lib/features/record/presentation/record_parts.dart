import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../capture/data/capture_models.dart';
import '../../capture/presentation/capture_flow.dart';

/// The large centred amount with its currency.
class HeroAmountField extends StatelessWidget {
  const HeroAmountField({
    super.key,
    required this.controller,
    required this.currency,
    required this.error,
    required this.onChanged,
  });

  final TextEditingController controller;
  final String currency;
  final String? error;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final style = NasehType.display.copyWith(
      color: NasehPalette.of(context).ink,
    );
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          spacing: 8,
          children: [
            Flexible(
              child: IntrinsicWidth(
                child: TextField(
                  controller: controller,
                  onChanged: onChanged,
                  autofocus: true,
                  textAlign: TextAlign.center,
                  textDirection: TextDirection.ltr,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: style,
                  decoration: InputDecoration(
                    hintText: '0',
                    hintStyle: style.copyWith(
                      color: context.tone(NasehColors.ink400),
                    ),
                    filled: false,
                    isCollapsed: true,
                    contentPadding: EdgeInsets.zero,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                  ),
                ),
              ),
            ),
            Text(
              currencyLabel(currency),
              style: NasehType.h3.copyWith(
                color: context.tone(NasehColors.ink600),
              ),
            ),
          ],
        ),
        if (error != null)
          Text(
            error!,
            style: NasehType.caption.copyWith(
              color: context.tone(NasehColors.danger600),
            ),
          ),
      ],
    );
  }
}

/// What is left in the budget that covers the chosen category.
class BudgetHint extends StatelessWidget {
  const BudgetHint({super.key, required this.budget});

  final Budget budget;

  @override
  Widget build(BuildContext context) {
    final over = budget.isOver;
    return Text(
      over
          ? tr(
              'عديت ميزانية ${budget.name} بـ ${formatAmount(-budget.remaining)}',
              'You went over the ${budget.name} budget by ${formatAmount(-budget.remaining)}',
            )
          : tr(
              'فاضلك ${formatAmount(budget.remaining)} في ميزانية ${budget.name}',
              '${formatAmount(budget.remaining)} left in the ${budget.name} budget',
            ),
      textAlign: TextAlign.center,
      style: NasehType.captionMedium.copyWith(
        color: over
            ? context.tone(NasehColors.danger500)
            : context.tone(NasehColors.brand600),
      ),
    );
  }
}

/// The most likely categories as chips, with the rest one tap away.
class CategoryPicker extends StatefulWidget {
  const CategoryPicker({
    super.key,
    required this.categories,
    required this.selectedId,
    required this.onSelected,
    required this.error,
    this.onManage,
  });

  final List<Category> categories;
  final String selectedId;
  final ValueChanged<String> onSelected;
  final String? error;

  /// Adds a last chip that opens the categories screen.
  final VoidCallback? onManage;

  static const shown = 6;

  @override
  State<CategoryPicker> createState() => _CategoryPickerState();
}

class _CategoryPickerState extends State<CategoryPicker> {
  var _all = false;

  List<Category> get _visible {
    final categories = widget.categories;
    if (_all || categories.length <= CategoryPicker.shown) return categories;
    final first = categories.take(CategoryPicker.shown).toList();
    final selected = categories
        .where((category) => category.id == widget.selectedId)
        .firstOrNull;
    if (selected == null || first.contains(selected)) return first;
    return [...first.take(CategoryPicker.shown - 1), selected];
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 16,
      children: [
        Row(
          children: [
            Expanded(child: NasehText('الفئة', style: NasehType.h3)),
            if (widget.categories.length > CategoryPicker.shown)
              InkWell(
                onTap: () => setState(() => _all = !_all),
                child: NasehText(
                  _all ? tr('أقل', 'Less') : tr('كل الفئات', 'All categories'),
                  style: NasehType.captionMedium.copyWith(
                    color: context.tone(NasehColors.brand600),
                  ),
                ),
              ),
          ],
        ),
        Wrap(
          spacing: 8,
          runSpacing: 10,
          children: [
            for (final category in _visible)
              NasehChip(
                label: category.ref.name,
                icon: categoryIcon(category.ref.icon),
                selected: category.id == widget.selectedId,
                onTap: () => widget.onSelected(category.id),
              ),
            if (widget.onManage != null)
              NasehChip(
                label: tr('عدّل الفئات', 'Edit categories'),
                icon: Lucide.edit,
                selected: false,
                onTap: widget.onManage!,
              ),
          ],
        ),
        if (widget.error != null)
          Text(
            widget.error!,
            style: NasehType.caption.copyWith(
              color: context.tone(NasehColors.danger600),
            ),
          ),
      ],
    );
  }
}

/// Ways of recording that arrive with automatic capture.
class CaptureShortcuts extends StatelessWidget {
  const CaptureShortcuts({super.key});

  static const _options = [
    (Lucide.mic, 'صوت', CaptureSource.voice),
    (Lucide.camera, 'إيصال', CaptureSource.receipt),
    (Lucide.sms, 'رسالة', CaptureSource.sms),
  ];

  @override
  Widget build(BuildContext context) {
    return Row(
      spacing: 10,
      children: [
        for (final (icon, label, source) in _options)
          Expanded(
            child: Material(
              color: context.tone(NasehColors.brand50),
              borderRadius: BorderRadius.circular(NasehShape.field),
              child: InkWell(
                borderRadius: BorderRadius.circular(NasehShape.field),
                onTap: () => openCapture(context, source),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    spacing: 6,
                    children: [
                      LucideIcon(
                        icon,
                        size: 18,
                        color: context.tone(NasehColors.brand600),
                      ),
                      NasehText(
                        label,
                        style: NasehType.captionMedium.copyWith(
                          color: context.tone(NasehColors.brand600),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// The note, typed straight into its row.
class NoteRow extends StatelessWidget {
  const NoteRow({super.key, required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        spacing: 10,
        children: [
          LucideIcon(
            Lucide.edit,
            size: 18,
            color: context.tone(NasehColors.ink400),
          ),
          Text(
            tr('ملاحظة', 'Note'),
            style: NasehType.body.copyWith(
              color: context.tone(NasehColors.ink600),
            ),
          ),
          Expanded(
            child: TextField(
              controller: controller,
              maxLength: 280,
              textAlign: TextAlign.end,
              style: NasehType.bodyStrong,
              decoration: InputDecoration.collapsed(
                hintText: nasehTranslate(context, 'اختياري'),
                hintStyle: NasehType.bodyStrong.copyWith(
                  color: context.tone(NasehColors.ink400),
                ),
                filled: false,
              ).copyWith(counterText: ''),
            ),
          ),
          LucideIcon(
            forwardChevron(context),
            size: 16,
            color: context.tone(NasehColors.ink400),
          ),
        ],
      ),
    );
  }
}
