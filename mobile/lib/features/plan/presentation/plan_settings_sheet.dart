import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/plan_models.dart';
import '../../finance/presentation/localized_field_label.dart';
import '../../goals/presentation/goal_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/plan_form.dart';
import '../../../core/localization/app_language.dart';

/// Opens the sheet with the figures the plan is worked out from.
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

/// The expected income and the emergency-fund months. The split itself is
/// changed from «غيّر طريقة التوزيع» on the plan.
class PlanSettingsSheet extends ConsumerStatefulWidget {
  const PlanSettingsSheet({super.key, required this.settings});

  final PlanSettings settings;

  @override
  ConsumerState<PlanSettingsSheet> createState() => _PlanSettingsSheetState();
}

class _PlanSettingsSheetState extends ConsumerState<PlanSettingsSheet> {
  late PlanForm _form = PlanForm.from(widget.settings);
  late final _income = TextEditingController(text: _form.expectedIncome);
  String? _incomeError;
  String? _serverError;
  bool _saving = false;

  @override
  void dispose() {
    _income.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final form = _form.copyWith(expectedIncome: _income.text);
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
            LabeledField(
              label: 'دخلك المتوقع في الشهر',
              controller: _income,
              number: true,
              hint: 'سيبه فاضي وناصح يحسبه',
              helper: 'لو سبته فاضي، ناصح بياخد دخلك الشهر اللي فات.',
              suffix: 'ج.م',
              error: _incomeError,
            ),
            const SizedBox(height: 16),
            LocalizedFieldLabel(
              tr(
                'صندوق الطوارئ يغطي ${monthCount(_form.emergencyMonths)}',
                'Emergency fund covers ${monthCount(_form.emergencyMonths)}',
              ),
            ),
            Slider(
              value: _form.emergencyMonths.toDouble(),
              min: minEmergencyMonths.toDouble(),
              max: maxEmergencyMonths.toDouble(),
              divisions: maxEmergencyMonths - minEmergencyMonths,
              label: monthCount(_form.emergencyMonths),
              onChanged: (value) => setState(
                () => _form = _form.copyWith(emergencyMonths: value.round()),
              ),
            ),
            NasehText(
              'الهدف المقترح = متوسط مصروفك الشهري × عدد الشهور.',
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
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
