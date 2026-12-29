import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/record_fields.dart';
import '../application/goal_form.dart';
import 'goal_style.dart';
import '../../../core/localization/app_language.dart';

/// Opens the sheet to add a goal, or to edit [editing]. [prefill] starts a new
/// goal from the figures of another. [canBeEmergency] offers the emergency
/// fund switch, which only one goal can have.
Future<Goal?> showGoalSheet(
  BuildContext context, {
  Goal? editing,
  GoalForm? prefill,
  bool canBeEmergency = false,
}) => showModalBottomSheet<Goal>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => GoalSheet(
    editing: editing,
    prefill: prefill,
    canBeEmergency: canBeEmergency,
  ),
);

class GoalSheet extends ConsumerStatefulWidget {
  const GoalSheet({
    super.key,
    this.editing,
    this.prefill,
    this.canBeEmergency = false,
  });

  final Goal? editing;
  final GoalForm? prefill;
  final bool canBeEmergency;

  @override
  ConsumerState<GoalSheet> createState() => _GoalSheetState();
}

class _GoalSheetState extends ConsumerState<GoalSheet> {
  late GoalForm _form;
  final _name = TextEditingController();
  final _target = TextEditingController();
  final _monthly = TextEditingController();
  final _note = TextEditingController();

  GoalErrors _errors = const {};
  String? _serverError;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    _form =
        widget.prefill ??
        (editing == null ? const GoalForm() : GoalForm.editing(editing));
    _name.text = _form.name;
    _target.text = _form.target;
    _monthly.text = _form.monthly;
    _note.text = _form.note;
  }

  @override
  void dispose() {
    _name.dispose();
    _target.dispose();
    _monthly.dispose();
    _note.dispose();
    super.dispose();
  }

  GoalForm _snapshot() => _form.copyWith(
    name: _name.text,
    target: _target.text,
    monthly: _monthly.text,
    note: _note.text,
  );

  void _update(GoalForm Function(GoalForm form) change) =>
      setState(() => _form = change(_snapshot()));

  Future<void> _pickDeadline() async {
    final today = DateUtils.dateOnly(DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.deadline ?? today.add(const Duration(days: 180)),
      firstDate: today,
      lastDate: today.add(const Duration(days: 365 * 30)),
    );
    if (picked != null && mounted) {
      _update((form) => form.copyWith(deadline: () => picked));
    }
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final errors = validateGoal(form);
    setState(() {
      _form = form;
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = widget.editing;
      final saved = editing == null
          ? await actions.createGoal(toGoalBody(form))
          : await actions.updateGoal(
              editing.id,
              toGoalBody(form, editing: true),
            );
      navigator.pop(saved);
    } on ApiException catch (error) {
      if (error.isPlanLimit) {
        navigator.pop();
        showErrorSnack(messenger, router, error);
      } else if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final editing = widget.editing != null;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(
        heightFactor: 1,
        child: Column(
          children: [
            SheetHeader(
              title: editing
                  ? tr('تعديل الهدف', 'Edit goal')
                  : tr('هدف جديد', 'New goal'),
              onClose: () => Navigator.pop(context),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                children: [
                  LabeledField(
                    label: 'اسم الهدف',
                    controller: _name,
                    hint: 'مثلاً: مصيف الساحل',
                    maxLength: 40,
                    error: _errors[GoalField.name],
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'المبلغ المطلوب',
                    controller: _target,
                    number: true,
                    hint: '0',
                    suffix: currencyLabel('EGP'),
                    error: _errors[GoalField.target],
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'هتحوّش كام كل شهر',
                    controller: _monthly,
                    number: true,
                    hint: '0',
                    suffix: currencyLabel('EGP'),
                    error: _errors[GoalField.monthly],
                  ),
                  const SizedBox(height: 16),
                  const LocalizedFieldLabel('عايز توصل إمتى'),
                  _DeadlineField(
                    deadline: _form.deadline,
                    onPick: _pickDeadline,
                    onClear: () =>
                        _update((form) => form.copyWith(deadline: () => null)),
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'ملاحظة (اختياري)',
                    controller: _note,
                    maxLength: 200,
                  ),
                  const SizedBox(height: 16),
                  const LocalizedFieldLabel('الأيقونة'),
                  _IconPicker(
                    selected: _form.icon,
                    tone: _form.tone,
                    onSelect: (icon) =>
                        _update((form) => form.copyWith(icon: icon)),
                  ),
                  const SizedBox(height: 16),
                  const LocalizedFieldLabel('اللون'),
                  _TonePicker(
                    selected: _form.tone,
                    onSelect: (tone) =>
                        _update((form) => form.copyWith(tone: tone)),
                  ),
                  const SizedBox(height: 8),
                  SwitchRow(
                    title: 'هدف أولوية',
                    subtitle: 'يظهر الأول في الأهداف',
                    value: _form.priority,
                    onChanged: (value) =>
                        _update((form) => form.copyWith(priority: value)),
                  ),
                  if (!editing && widget.canBeEmergency)
                    SwitchRow(
                      title: 'ده صندوق الطوارئ',
                      subtitle: 'بيدخل في حساب صحتك المالية',
                      value: _form.emergency,
                      onChanged: (value) =>
                          _update((form) => form.copyWith(emergency: value)),
                    ),
                  ErrorText(_serverError),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: SubmitButton(
                label: editing
                    ? tr('احفظ', 'Save')
                    : tr('ضيف الهدف', 'Add goal'),
                loading: _saving,
                onPressed: _submit,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DeadlineField extends StatelessWidget {
  const _DeadlineField({
    required this.deadline,
    required this.onPick,
    required this.onClear,
  });

  final DateTime? deadline;
  final VoidCallback onPick;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final date = deadline;
    return InkWell(
      onTap: onPick,
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      child: InputDecorator(
        decoration: InputDecoration(
          suffixIcon: date == null
              ? const FieldIcon(Lucide.calendar)
              : IconButton(
                  tooltip: 'امسح الميعاد',
                  icon: const LucideIcon(Lucide.close, size: 18),
                  onPressed: onClear,
                ),
        ),
        child: Text(
          date == null ? tr('من غير ميعاد', 'No due date') : monthYear(date),
          style: NasehTextStyles.body.copyWith(
            color: date == null
                ? NasehPalette.of(context).subtle
                : NasehPalette.of(context).ink,
          ),
        ),
      ),
    );
  }
}

class _IconPicker extends StatelessWidget {
  const _IconPicker({
    required this.selected,
    required this.tone,
    required this.onSelect,
  });

  final String selected;
  final String tone;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final colors = toneColors(tone);
    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: [
        for (final entry in goalIcons.entries)
          Semantics(
            button: true,
            selected: entry.key == selected,
            label: entry.key,
            child: InkWell(
              onTap: () => onSelect(entry.key),
              borderRadius: BorderRadius.circular(NasehShape.tile),
              child: Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: entry.key == selected
                      ? context.tone(colors.background)
                      : NasehPalette.of(context).surface,
                  borderRadius: BorderRadius.circular(NasehShape.tile),
                  border: Border.all(
                    color: entry.key == selected
                        ? context.tone(colors.foreground)
                        : NasehPalette.of(context).line,
                  ),
                ),
                alignment: Alignment.center,
                child: LucideIcon(
                  entry.value,
                  size: 20,
                  color: entry.key == selected
                      ? context.tone(colors.foreground)
                      : NasehPalette.of(context).muted,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _TonePicker extends StatelessWidget {
  const _TonePicker({required this.selected, required this.onSelect});

  final String selected;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: [
        for (final tone in goalTones)
          Semantics(
            button: true,
            selected: tone == selected,
            label: tone,
            child: InkWell(
              onTap: () => onSelect(tone),
              customBorder: const CircleBorder(),
              child: Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: context.tone(toneColors(tone).foreground),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: tone == selected
                        ? NasehPalette.of(context).ink
                        : Colors.transparent,
                    width: 2,
                  ),
                ),
                alignment: Alignment.center,
                child: tone == selected
                    ? const LucideIcon(
                        Lucide.check,
                        size: 16,
                        color: Colors.white,
                      )
                    : null,
              ),
            ),
          ),
      ],
    );
  }
}
