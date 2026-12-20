import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../../core/localization/naseh_localizations.dart';

import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/plan_models.dart';
import '../../goals/presentation/goal_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/plan_form.dart';

/// Opens the sheet that changes how the plan is worked out.
Future<bool?> showPlanSettingsSheet(
  BuildContext context,
  PlanSettings settings,
) => showModalBottomSheet<bool>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => PlanSettingsSheet(settings: settings),
);

class PlanSettingsSheet extends ConsumerStatefulWidget {
  const PlanSettingsSheet({super.key, required this.settings});

  final PlanSettings settings;

  @override
  ConsumerState<PlanSettingsSheet> createState() => _PlanSettingsSheetState();
}

class _PlanSettingsSheetState extends ConsumerState<PlanSettingsSheet> {
  late PlanForm _form;
  final _income = TextEditingController();
  String? _incomeError;
  String? _serverError;
  String? _allocationError;
  late final TextEditingController _essentials;
  late final TextEditingController _wants;
  late final TextEditingController _savings;
  bool _custom = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _form = PlanForm.from(widget.settings);
    _income.text = _form.expectedIncome;
    final allocation = _form.allocation;
    _custom = allocation != null;
    _essentials = TextEditingController(
      text: (allocation?.essentials ?? 50).toString(),
    );
    _wants = TextEditingController(text: (allocation?.wants ?? 30).toString());
    _savings = TextEditingController(
      text: (allocation?.savings ?? 20).toString(),
    );
  }

  @override
  void dispose() {
    _income.dispose();
    _essentials.dispose();
    _wants.dispose();
    _savings.dispose();
    super.dispose();
  }

  PlanForm _snapshot() => _form.copyWith(
    expectedIncome: _income.text,
    allocation: () => !_custom
        ? null
        : PlanAllocation(
            essentials: int.tryParse(_essentials.text) ?? -1,
            wants: int.tryParse(_wants.text) ?? -1,
            savings: int.tryParse(_savings.text) ?? -1,
          ),
  );

  void _update(PlanForm Function(PlanForm form) change) =>
      setState(() => _form = change(_snapshot()));

  Future<void> _submit() async {
    final form = _snapshot();
    final error = validatePlan(form);
    setState(() {
      _form = form;
      _incomeError = error == 'لازم مجموع نسب الخطة يكون 100%.' ? null : error;
      _allocationError = error == 'لازم مجموع نسب الخطة يكون 100%.'
          ? error
          : null;
      _serverError = null;
    });
    if (error != null) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      await ref.read(financeActionsProvider).updatePlan(toPlanBody(form));
      navigator.pop(true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final payFirst = _form.strategy == PlanStrategy.payYourselfFirst;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SheetHeader(
              title: 'إعدادات الخطة',
              subtitle: 'ناصح بيحسب خطتك على الأرقام دي.',
              padding: const EdgeInsets.only(bottom: 16),
              onClose: () => Navigator.pop(context),
            ),
            const LocalizedFieldLabel('استراتيجية الشهر'),
            NasehSegments<PlanStrategy>(
              options: const {
                PlanStrategy.rule503020: '50 / 30 / 20',
                PlanStrategy.payYourselfFirst: 'ادخر الأول',
              },
              selected: _form.strategy,
              onSelected: (strategy) =>
                  _update((form) => form.copyWith(strategy: strategy)),
            ),
            SwitchRow(
              title: 'تخصيص نسب الخطة',
              value: _custom,
              onChanged: (value) => setState(() => _custom = value),
            ),
            if (_custom) ...[
              Row(
                spacing: 8,
                children: [
                  Expanded(
                    child: LabeledField(
                      label: 'ضروريات',
                      controller: _essentials,
                      number: true,
                      suffix: '%',
                    ),
                  ),
                  Expanded(
                    child: LabeledField(
                      label: 'رغبات',
                      controller: _wants,
                      number: true,
                      suffix: '%',
                    ),
                  ),
                  Expanded(
                    child: LabeledField(
                      label: 'ادخار',
                      controller: _savings,
                      number: true,
                      suffix: '%',
                    ),
                  ),
                ],
              ),
            ],
            if (payFirst && !_custom) ...[
              const SizedBox(height: 16),
              LocalizedFieldLabel(
                'هتدخر ${formatPercent(_form.savingsPercent)} من دخلك',
              ),
              Slider(
                value: _form.savingsPercent.toDouble(),
                min: minSavingsPercent.toDouble(),
                max: maxSavingsPercent.toDouble(),
                divisions: maxSavingsPercent - minSavingsPercent,
                label: formatPercent(_form.savingsPercent),
                onChanged: (value) => _update(
                  (form) => form.copyWith(savingsPercent: value.round()),
                ),
              ),
            ],
            const SizedBox(height: 16),
            LabeledField(
              label: 'دخلك المتوقع في الشهر',
              controller: _income,
              number: true,
              hint: 'سيبه فاضي وناصح يحسبه',
              suffix: 'ج.م',
              error: _incomeError,
            ),
            const SizedBox(height: 16),
            LocalizedFieldLabel(
              'صندوق الطوارئ يغطي ${monthCount(_form.emergencyMonths)}',
            ),
            Slider(
              value: _form.emergencyMonths.toDouble(),
              min: minEmergencyMonths.toDouble(),
              max: maxEmergencyMonths.toDouble(),
              divisions: maxEmergencyMonths - minEmergencyMonths,
              label: monthCount(_form.emergencyMonths),
              onChanged: (value) => _update(
                (form) => form.copyWith(emergencyMonths: value.round()),
              ),
            ),
            const SizedBox(height: 12),
            const NasehText('نسبة الاستثمار من الادخار'),
            Slider(
              value: (_form.investmentPercent ?? 0).toDouble(),
              min: 0,
              max: 100,
              divisions: 100,
              label: formatPercent(_form.investmentPercent ?? 0),
              onChanged: (value) => _update(
                (form) => form.copyWith(investmentPercent: value.round()),
              ),
            ),
            if (_allocationError != null && _custom)
              ErrorText(_allocationError),
            ErrorText(_serverError),
            const SizedBox(height: 20),
            SubmitButton(label: 'احفظ', loading: _saving, onPressed: _submit),
          ],
        ),
      ),
    );
  }
}
