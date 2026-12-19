import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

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
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _form = PlanForm.from(widget.settings);
    _income.text = _form.expectedIncome;
  }

  @override
  void dispose() {
    _income.dispose();
    super.dispose();
  }

  PlanForm _snapshot() => _form.copyWith(expectedIncome: _income.text);

  void _update(PlanForm Function(PlanForm form) change) =>
      setState(() => _form = change(_snapshot()));

  Future<void> _submit() async {
    final form = _snapshot();
    final error = validatePlan(form);
    setState(() {
      _form = form;
      _incomeError = error;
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
            if (payFirst) ...[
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
            ErrorText(_serverError),
            const SizedBox(height: 20),
            SubmitButton(label: 'احفظ', loading: _saving, onPressed: _submit),
          ],
        ),
      ),
    );
  }
}
