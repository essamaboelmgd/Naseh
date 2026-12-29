import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/data/plan_models.dart';
import '../application/plan_form.dart';
import 'plan_style.dart';
import 'share_editor.dart';
import '../../../core/localization/app_language.dart';

const _previewDelay = Duration(milliseconds: 350);

Future<bool?> showInvestmentSheet(BuildContext context, FinancialPlan plan) =>
    showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => InvestmentSheet(plan: plan),
    );

/// Shares the investment money across kinds; with a preset split it also sets
/// how much of the savings goes to investing.
class InvestmentSheet extends ConsumerStatefulWidget {
  const InvestmentSheet({super.key, required this.plan});

  final FinancialPlan plan;

  @override
  ConsumerState<InvestmentSheet> createState() => _InvestmentSheetState();
}

class _InvestmentSheetState extends ConsumerState<InvestmentSheet> {
  late InvestmentDraft _draft = investmentDraftOf(
    widget.plan.settings.investmentSplit,
  );
  late int _percentOfSavings = widget.plan.settings.investmentPercent ?? 0;
  PlanPreview? _preview;
  Timer? _debounce;
  bool _saving = false;
  String? _error;

  bool get _fromSavings =>
      widget.plan.investment?.source != InvestmentSource.investmentsBucket;

  bool get _valid => _draft.total == 0 || _draft.state == ShareState.complete;

  @override
  void initState() {
    super.initState();
    _schedulePreview();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  /// The split the plan uses now, as the server reported it.
  Map<BucketKey, int> get _allocation {
    final settings = widget.plan.settings;
    return settings.allocation?.asMap ??
        widget.plan.splitOf(settings.strategy)?.percents ??
        const {};
  }

  void _schedulePreview() {
    _debounce?.cancel();
    if (!_valid || _allocation.isEmpty) return;
    _debounce = Timer(_previewDelay, () async {
      final draft = _draft;
      try {
        final preview = await ref.read(financeRepositoryProvider).previewPlan({
          'allocation': PlanAllocation.fromMap(_allocation).toJson(),
          'investmentPercent': _percentOfSavings,
          'investmentSplit': draft.total == 0
              ? null
              : investmentSplitJson(draft),
        });
        if (mounted && identical(draft, _draft)) {
          setState(() => _preview = preview);
        }
      } on ApiException {
        if (mounted) setState(() => _preview = null);
      }
    });
  }

  void _edit(InvestmentDraft draft) {
    setState(() {
      _draft = draft;
      _preview = null;
    });
    _schedulePreview();
  }

  Future<void> _save() async {
    if (!_valid) {
      setState(
        () => _error = tr(
          'لازم مجموع النسب يبقى 100%.',
          'The shares must add up to 100%.',
        ),
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final navigator = Navigator.of(context);
    try {
      await ref
          .read(financeActionsProvider)
          .updatePlan(
            investmentBody(
              _draft,
              percentOfSavings: _fromSavings ? _percentOfSavings : null,
            ),
          );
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

  int? _amountOf(InvestmentKind kind) => _preview?.investment.split
      .where((share) => share.kind == kind)
      .firstOrNull
      ?.amount;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final planned = _preview?.investment.planned;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 12,
          children: [
            SheetHeader(
              title: 'قسّم فلوس الاستثمار',
              subtitle: 'حدد نسبة كل نوع، وناصح يحسب كل نوع ياخد كام كل شهر.',
              padding: const EdgeInsets.only(bottom: 4),
              onClose: () => Navigator.pop(context),
            ),
            if (_fromSavings) ...[
              Text(
                tr(
                  '${formatPercent(_percentOfSavings)} من فلوس الادخار تروح للاستثمار',
                  '${formatPercent(_percentOfSavings)} of savings goes to investing',
                ),
                style: NasehType.bodyStrong,
              ),
              Slider(
                value: _percentOfSavings.toDouble(),
                max: fullShare.toDouble(),
                divisions: fullShare ~/ 5,
                label: formatPercent(_percentOfSavings),
                onChanged: (value) {
                  setState(() => _percentOfSavings = value.round());
                  _schedulePreview();
                },
              ),
            ],
            if (planned != null)
              Text(
                tr(
                  'هتستثمر ${formatMoney(planned, currency: widget.plan.currency)} في الشهر',
                  'You invest ${formatMoney(planned, currency: widget.plan.currency)} a month',
                ),
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
            for (final kind in InvestmentKind.values)
              ShareEditorRow(
                color: investmentColors[kind]!,
                title: investmentTitles[kind]!,
                value: _draft.percents[kind] ?? 0,
                amount: _amountOf(kind),
                currency: widget.plan.currency,
                onChanged: (value) => _edit(_draft.set(kind, value)),
              ),
            if (_draft.total == 0)
              NasehText(
                'سيب الكل صفر لو مش عايز تقسمها دلوقتي.',
                style: NasehType.caption.copyWith(color: palette.muted),
              )
            else
              ShareTotal(
                draft: _draft,
                fillLabel: 'حطهم في حاجة تانية',
                onFill: () => _edit(_draft.fillWith(InvestmentKind.other)),
              ),
            ErrorText(_error),
            SubmitButton(label: 'احفظ', loading: _saving, onPressed: _save),
          ],
        ),
      ),
    );
  }
}
