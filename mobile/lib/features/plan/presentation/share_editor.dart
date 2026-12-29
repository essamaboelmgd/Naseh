import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../application/plan_form.dart';
import '../../../core/localization/app_language.dart';

const _step = 5;

/// One part of a split the user sets: colour, name, a − / + stepper with the
/// percentage in between, and the amount the server worked out for it.
class ShareEditorRow extends StatefulWidget {
  const ShareEditorRow({
    super.key,
    required this.color,
    required this.title,
    required this.value,
    required this.onChanged,
    this.note,
    this.amount,
    this.currency = 'EGP',
  });

  final Color color;
  final String title;
  final String? note;
  final int value;
  final ValueChanged<int> onChanged;

  /// From the server's preview; null while the total is not 100.
  final int? amount;
  final String currency;

  @override
  State<ShareEditorRow> createState() => _ShareEditorRowState();
}

class _ShareEditorRowState extends State<ShareEditorRow> {
  late final _controller = TextEditingController(text: '${widget.value}');
  final _focus = FocusNode();

  @override
  void didUpdateWidget(ShareEditorRow old) {
    super.didUpdateWidget(old);
    final typed = parseWholeNumber(_controller.text);
    if (typed != widget.value && !_focus.hasFocus) {
      _controller.text = '${widget.value}';
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _nudge(int delta) {
    final next = (widget.value + delta).clamp(0, fullShare);
    _controller.text = '$next';
    widget.onChanged(next);
  }

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Row(
      spacing: 10,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: widget.color,
            shape: BoxShape.circle,
          ),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NasehText(widget.title, style: NasehType.bodyStrong),
              Text(
                widget.amount == null
                    ? nasehTranslate(context, widget.note ?? '')
                    : formatMoney(widget.amount!, currency: widget.currency),
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
            ],
          ),
        ),
        PlanStepButton(
          label: tr(
            'قلّل ${widget.title}',
            'Decrease ${nasehTranslate(context, widget.title)}',
          ),
          onTap: widget.value == 0 ? null : () => _nudge(-_step),
        ),
        SizedBox(
          width: 58,
          child: TextField(
            key: ValueKey('share-${widget.title}'),
            controller: _controller,
            focusNode: _focus,
            textAlign: TextAlign.center,
            keyboardType: TextInputType.number,
            inputFormatters: [
              FilteringTextInputFormatter.allow(RegExp('[0-9٠-٩]')),
            ],
            style: NasehType.bodyStrong,
            decoration: const InputDecoration(
              suffixText: '%',
              isDense: true,
              contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 10),
            ),
            onChanged: (text) => widget.onChanged(
              (parseWholeNumber(text) ?? 0).clamp(0, fullShare),
            ),
          ),
        ),
        PlanStepButton(
          icon: Lucide.plus,
          label: tr(
            'زوّد ${widget.title}',
            'Increase ${nasehTranslate(context, widget.title)}',
          ),
          onTap: widget.value >= fullShare ? null : () => _nudge(_step),
        ),
      ],
    );
  }
}

/// A small square − or + button; a null [icon] draws the minus.
class PlanStepButton extends StatelessWidget {
  const PlanStepButton({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
  });

  final String label;
  final VoidCallback? onTap;
  final LucideIconData? icon;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final color = onTap == null ? palette.subtle : palette.ink;
    return Semantics(
      button: true,
      label: nasehTranslate(context, label),
      child: InkResponse(
        onTap: onTap,
        radius: 22,
        child: Container(
          width: 34,
          height: 34,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: palette.soft,
            borderRadius: BorderRadius.circular(10),
          ),
          child: icon == null
              ? Container(width: 12, height: 2, color: color)
              : LucideIcon(icon!, size: 16, color: color),
        ),
      ),
    );
  }
}

/// The running total under a split: fine at 100, otherwise what is missing or
/// extra, with a one-tap fix when something is missing.
class ShareTotal extends StatelessWidget {
  const ShareTotal({
    super.key,
    required this.draft,
    this.fillLabel,
    this.onFill,
  });

  final ShareDraft<Object> draft;

  /// Where the missing percent would go, e.g. «حطهم في الادخار».
  final String? fillLabel;
  final VoidCallback? onFill;

  @override
  Widget build(BuildContext context) {
    final (color, background, text) = switch (draft.state) {
      ShareState.complete => (
        context.tone(NasehColors.brand600),
        NasehPalette.of(context).brandSoft,
        tr(
          'المجموع ${formatPercent(draft.total)}، تمام كده',
          'Total ${formatPercent(draft.total)}, all set',
        ),
      ),
      ShareState.short => (
        context.tone(NasehColors.warning700),
        context.tone(NasehColors.warning50),
        tr(
          'المجموع ${formatPercent(draft.total)}: فاضل ${formatPercent(draft.gap)} توزّعهم',
          'Total ${formatPercent(draft.total)}: ${formatPercent(draft.gap)} left to share out',
        ),
      ),
      ShareState.over => (
        context.tone(NasehColors.danger600),
        context.tone(NasehColors.danger50),
        tr(
          'المجموع ${formatPercent(draft.total)}: زيادة ${formatPercent(draft.gap)}، قلّل حاجة',
          'Total ${formatPercent(draft.total)}: ${formatPercent(draft.gap)} too much, lower one',
        ),
      ),
    };
    final brightText =
        Theme.of(context).brightness == Brightness.dark &&
        draft.state == ShareState.complete;
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          spacing: 8,
          children: [
            LucideIcon(
              draft.state == ShareState.complete ? Lucide.check : Lucide.alert,
              size: 16,
              color: brightText ? NasehColors.brand400 : color,
            ),
            Expanded(
              child: Text(
                text,
                style: NasehType.captionMedium.copyWith(
                  color: brightText ? NasehColors.brand400 : color,
                ),
              ),
            ),
            if (draft.state == ShareState.short && onFill != null)
              TextButton(
                onPressed: onFill,
                style: TextButton.styleFrom(
                  foregroundColor: color,
                  visualDensity: VisualDensity.compact,
                ),
                child: NasehText(fillLabel ?? tr('كمّل', 'Fill')),
              ),
          ],
        ),
      ),
    );
  }
}
