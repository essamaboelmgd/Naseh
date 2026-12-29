import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/data/plan_models.dart';
import '../application/plan_form.dart';
import 'plan_donut.dart';
import 'plan_style.dart';
import 'share_editor.dart';
import '../../../core/localization/app_language.dart';

const _previewDelay = Duration(milliseconds: 350);

/// The three ways to split the income: the two presets and a custom split.
enum SplitChoice { rule503020, payYourselfFirst, custom }

Future<bool?> showSplitSheet(BuildContext context, FinancialPlan plan) =>
    showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => SplitSheet(plan: plan),
    );

class SplitSheet extends ConsumerStatefulWidget {
  const SplitSheet({super.key, required this.plan});

  final FinancialPlan plan;

  @override
  ConsumerState<SplitSheet> createState() => _SplitSheetState();
}

class _SplitSheetState extends ConsumerState<SplitSheet> {
  late SplitChoice _choice;
  late int _savingsPercent = widget.plan.settings.savingsPercent.clamp(
    minSavingsPercent,
    maxSavingsPercent,
  );
  late SplitDraft _draft = splitDraftOf(
    widget.plan.settings,
    widget.plan.splitOf(widget.plan.settings.strategy),
  );
  PlanPreview? _preview;
  Timer? _debounce;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final settings = widget.plan.settings;
    _choice = settings.allocation != null
        ? SplitChoice.custom
        : settings.strategy == PlanStrategy.payYourselfFirst
        ? SplitChoice.payYourselfFirst
        : SplitChoice.rule503020;
    if (_choice == SplitChoice.custom) _schedulePreview();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _schedulePreview() {
    _debounce?.cancel();
    if (_draft.state != ShareState.complete) return;
    _debounce = Timer(_previewDelay, () async {
      final draft = _draft;
      try {
        final preview = await ref
            .read(financeRepositoryProvider)
            .previewPlan(customSplitBody(draft));
        if (mounted && identical(draft, _draft)) {
          setState(() => _preview = preview);
        }
      } on ApiException {
        if (mounted) setState(() => _preview = null);
      }
    });
  }

  void _edit(SplitDraft draft) {
    setState(() {
      _draft = draft;
      _preview = null;
    });
    _schedulePreview();
  }

  void _choose(SplitChoice choice) {
    setState(() {
      _choice = choice;
      _error = null;
    });
    if (choice == SplitChoice.custom) _schedulePreview();
  }

  Future<void> _save() async {
    if (_choice == SplitChoice.custom && _draft.state != ShareState.complete) {
      setState(
        () => _error = tr(
          'لازم مجموع النسب يبقى 100%.',
          'The shares must add up to 100%.',
        ),
      );
      return;
    }
    final body = switch (_choice) {
      SplitChoice.rule503020 => presetBody(PlanStrategy.rule503020, 0),
      SplitChoice.payYourselfFirst => presetBody(
        PlanStrategy.payYourselfFirst,
        _savingsPercent,
      ),
      SplitChoice.custom => customSplitBody(_draft),
    };
    setState(() {
      _saving = true;
      _error = null;
    });
    final navigator = Navigator.of(context);
    try {
      await ref.read(financeActionsProvider).updatePlan(body);
      navigator.pop(true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    final rule = plan.splitOf(PlanStrategy.rule503020);
    final payFirst = plan.splitOf(PlanStrategy.payYourselfFirst);
    final payFirstSaved =
        _savingsPercent == plan.settings.savingsPercent && payFirst != null;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 12,
          children: [
            SheetHeader(
              title: 'طريقة توزيع دخلك',
              subtitle: 'اختار طريقة، وشوف كل جزء هياخد كام من دخلك.',
              padding: const EdgeInsets.only(bottom: 4),
              onClose: () => Navigator.pop(context),
            ),
            _ChoiceCard(
              title: strategyTitles[PlanStrategy.rule503020]!,
              line: strategyLines[PlanStrategy.rule503020]!,
              selected: _choice == SplitChoice.rule503020,
              onTap: () => _choose(SplitChoice.rule503020),
              percents: rule?.percents ?? const {},
              amounts: rule?.amounts,
              currency: plan.currency,
            ),
            _ChoiceCard(
              title: strategyTitles[PlanStrategy.payYourselfFirst]!,
              line: strategyLines[PlanStrategy.payYourselfFirst]!,
              selected: _choice == SplitChoice.payYourselfFirst,
              onTap: () => _choose(SplitChoice.payYourselfFirst),
              percents: payFirstSaved ? payFirst.percents : const {},
              amounts: payFirstSaved ? payFirst.amounts : null,
              currency: plan.currency,
              extra: _choice != SplitChoice.payYourselfFirst
                  ? null
                  : _SavingsSlider(
                      value: _savingsPercent,
                      onChanged: (value) =>
                          setState(() => _savingsPercent = value),
                    ),
            ),
            _ChoiceCard(
              title: 'قسّم بإيدك',
              line:
                  'حدد نسبة كل جزء بنفسك. أي جزء ممكن يبقى صفر، والمجموع لازم يبقى 100%.',
              selected: _choice == SplitChoice.custom,
              onTap: () => _choose(SplitChoice.custom),
              percents: _choice == SplitChoice.custom
                  ? _draft.percents
                  : const {},
              currency: plan.currency,
              extra: _choice != SplitChoice.custom
                  ? null
                  : _CustomEditor(
                      draft: _draft,
                      preview: _preview,
                      currency: plan.currency,
                      onChanged: _edit,
                    ),
            ),
            ErrorText(_error),
            SubmitButton(
              label: 'احفظ التوزيع',
              loading: _saving,
              onPressed: _save,
            ),
          ],
        ),
      ),
    );
  }
}

class _ChoiceCard extends StatelessWidget {
  const _ChoiceCard({
    required this.title,
    required this.line,
    required this.selected,
    required this.onTap,
    required this.percents,
    required this.currency,
    this.amounts,
    this.extra,
  });

  final String title;
  final String line;
  final bool selected;
  final VoidCallback onTap;
  final Map<BucketKey, int> percents;
  final Map<BucketKey, int>? amounts;
  final String currency;
  final Widget? extra;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final shown = percents.entries.where((entry) => entry.value > 0).toList();
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? palette.brandSoft : palette.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(
            color: selected ? NasehColors.brand500 : palette.line,
            width: selected ? 1.5 : 1,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 12,
                  children: [
                    _Radio(selected: selected),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 2,
                        children: [
                          NasehText(title, style: NasehType.bodyStrong),
                          NasehText(
                            line,
                            style: NasehType.caption.copyWith(
                              color: palette.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (shown.isNotEmpty)
                      PlanDonut(
                        size: 64,
                        thickness: 9,
                        slices: [
                          for (final entry in shown)
                            (
                              percent: entry.value,
                              color: bucketColors[entry.key]!,
                            ),
                        ],
                      ),
                  ],
                ),
                if (shown.isNotEmpty && extra == null)
                  Wrap(
                    spacing: 12,
                    runSpacing: 6,
                    children: [
                      for (final entry in shown)
                        _Chip(
                          color: bucketColors[entry.key]!,
                          text:
                              '${bucketTitles[entry.key]} ${formatPercent(entry.value)}'
                              '${amounts?[entry.key] == null ? '' : ' · ${formatAmount(amounts![entry.key]!)}'}',
                        ),
                    ],
                  ),
                ?extra,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Radio extends StatelessWidget {
  const _Radio({required this.selected});

  final bool selected;

  @override
  Widget build(BuildContext context) => Container(
    width: 22,
    height: 22,
    margin: const EdgeInsets.only(top: 2),
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: selected ? NasehColors.brand500 : null,
      shape: BoxShape.circle,
      border: selected
          ? null
          : Border.all(color: NasehPalette.of(context).line, width: 2),
    ),
    child: selected
        ? const LucideIcon(Lucide.check, size: 12, color: Colors.white)
        : null,
  );
}

class _Chip extends StatelessWidget {
  const _Chip({required this.color, required this.text});

  final Color color;
  final String text;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    spacing: 6,
    children: [
      Container(
        width: 8,
        height: 8,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle),
      ),
      Text(
        text,
        style: NasehType.caption.copyWith(color: NasehPalette.of(context).ink),
      ),
    ],
  );
}

class _SavingsSlider extends StatelessWidget {
  const _SavingsSlider({required this.value, required this.onChanged});

  final int value;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        tr(
          'هتشيل ${formatPercent(value)} من دخلك أول ما تقبض',
          'You set aside ${formatPercent(value)} of your income as soon as you are paid',
        ),
        style: NasehType.captionMedium,
      ),
      Slider(
        value: value.toDouble(),
        min: minSavingsPercent.toDouble(),
        max: maxSavingsPercent.toDouble(),
        divisions: maxSavingsPercent - minSavingsPercent,
        label: formatPercent(value),
        onChanged: (next) => onChanged(next.round()),
      ),
    ],
  );
}

class _CustomEditor extends StatelessWidget {
  const _CustomEditor({
    required this.draft,
    required this.preview,
    required this.currency,
    required this.onChanged,
  });

  final SplitDraft draft;
  final PlanPreview? preview;
  final String currency;
  final ValueChanged<SplitDraft> onChanged;

  @override
  Widget build(BuildContext context) => Column(
    spacing: 12,
    children: [
      for (final key in BucketKey.values)
        ShareEditorRow(
          color: bucketColors[key]!,
          title: bucketTitles[key]!,
          note: bucketNotes[key],
          value: draft.percents[key] ?? 0,
          amount: preview?.buckets[key],
          currency: currency,
          onChanged: (value) => onChanged(draft.set(key, value)),
        ),
      ShareTotal(
        draft: draft,
        fillLabel: 'حطهم في الادخار',
        onFill: () => onChanged(draft.fillWith(BucketKey.savings)),
      ),
      if (preview == null && draft.state == ShareState.complete)
        NasehText(
          'بنحسب المبالغ من دخلك…',
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
    ],
  );
}
