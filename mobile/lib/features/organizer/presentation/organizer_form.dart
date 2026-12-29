import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../finance/application/finance_providers.dart';
import '../data/organizer_repository.dart';
import '../../../core/localization/app_language.dart';

Future<void> showOrganizerForm(
  BuildContext context, {
  OrganizerKind kind = OrganizerKind.task,
  OrganizerItem? editing,
}) => Navigator.of(context, rootNavigator: true).push<void>(
  MaterialPageRoute<void>(
    builder: (_) => OrganizerFormScreen(kind: kind, editing: editing),
  ),
);

class OrganizerFormScreen extends ConsumerStatefulWidget {
  const OrganizerFormScreen({
    super.key,
    this.kind = OrganizerKind.task,
    this.editing,
  });

  final OrganizerKind kind;
  final OrganizerItem? editing;

  @override
  ConsumerState<OrganizerFormScreen> createState() => _OrganizerFormState();
}

class _OrganizerFormState extends ConsumerState<OrganizerFormScreen> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _title;
  late final TextEditingController _amount;
  late OrganizerKind _kind;
  late OrganizerPriority _priority;
  late String _currency;
  DateTime? _due;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final item = widget.editing;
    _kind = item?.kind ?? widget.kind;
    _priority = item?.priority ?? OrganizerPriority.normal;
    _due = item?.dueAt;
    _currency = item?.currency ?? 'EGP';
    _title = TextEditingController(text: item?.title);
    _amount = TextEditingController(
      text: item?.amount == null ? '' : toInputText(item!.amount!),
    );
  }

  @override
  void dispose() {
    _title.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: _due ?? now,
      firstDate: DateTime(1900),
      lastDate: DateTime(2100),
    );
    if (!mounted || date == null) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(_due ?? now),
    );
    if (!mounted || time == null) return;
    setState(
      () => _due = DateTime(
        date.year,
        date.month,
        date.day,
        time.hour,
        time.minute,
      ),
    );
  }

  Future<void> _save() async {
    if (_saving || !_form.currentState!.validate()) return;
    if (_kind == OrganizerKind.appointment && _due == null) {
      setState(
        () => _error = tr(
          'اختار ميعاد للموعد الأول.',
          'Choose a time for the first appointment.',
        ),
      );
      return;
    }
    final amount = _amount.text.trim().isEmpty
        ? null
        : parsePiastres(_amount.text);
    final full = <String, Object?>{
      'title': _title.text.trim(),
      'kind': _kind.wire,
      'dueAt': _due?.toUtc().toIso8601String(),
      'priority': _priority.wire,
      'amount': amount,
      'currency': amount == null ? null : _currency,
    };
    final item = widget.editing;
    final Json body = item == null
        ? full
        : {
            if (full['title'] != item.title) 'title': full['title'],
            if (_kind != item.kind) 'kind': _kind.wire,
            if (_due != item.dueAt) 'dueAt': full['dueAt'],
            if (_priority != item.priority) 'priority': _priority.wire,
            if (amount != item.amount ||
                (amount != null && _currency != item.currency)) ...{
              'amount': amount,
              'currency': full['currency'],
            },
          };
    if (body.isEmpty) {
      Navigator.of(context).pop();
      return;
    }
    await _run(() async {
      final repo = ref.read(organizerRepositoryProvider);
      if (item == null) {
        await repo.create(body);
      } else {
        await repo.update(item.id, body);
      }
    });
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const NasehText('تمسح العنصر؟'),
        content: const NasehText('مش هتقدر ترجع العنصر بعد الحذف.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('امسح'),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    await _run(
      () => ref.read(organizerRepositoryProvider).delete(widget.editing!.id),
    );
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_saving) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await action();
      if (!mounted) return;
      ref.invalidate(organizerItemsProvider);
      if (widget.editing?.reserved == true) {
        ref
          ..invalidate(dashboardProvider)
          ..invalidate(planProvider);
      }
      Navigator.of(context).pop();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: NasehAppBar(
      title: widget.editing == null
          ? tr('إضافة جديدة', 'Add new')
          : tr('تعديل', 'Edit'),
      balanced: false,
    ),
    body: SafeArea(
      top: false,
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: Form(
            key: _form,
            child: ListView(
              padding: const EdgeInsets.all(20),
              children: [
                NasehSegments(
                  options: {
                    for (final kind in OrganizerKind.values) kind: kind.plural,
                  },
                  selected: _kind,
                  enabled: !_saving,
                  onSelected: (kind) => setState(() => _kind = kind),
                ),
                const SizedBox(height: 20),
                TextFormField(
                  controller: _title,
                  maxLength: 80,
                  decoration: InputDecoration(
                    labelText: nasehTranslate(context, 'العنوان'),
                  ),
                  validator: (value) => value == null || value.trim().length < 2
                      ? tr(
                          'اكتب عنوان من حرفين على الأقل.',
                          'Enter a title with at least two characters.',
                        )
                      : null,
                ),
                const SizedBox(height: 16),
                NasehText('الأولوية', style: NasehType.bodyStrong),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    for (final priority in OrganizerPriority.values)
                      NasehChip(
                        label: priority.label,
                        selected: _priority == priority,
                        onTap: () => setState(() => _priority = priority),
                      ),
                  ],
                ),
                const SizedBox(height: 16),
                OutlinedButton.icon(
                  onPressed: _saving ? null : _pickDate,
                  icon: const LucideIcon(Lucide.calendar, size: 18),
                  label: Text(
                    _due == null
                        ? _kind == OrganizerKind.appointment
                              ? tr('اختار ميعاد', 'Choose a date and time')
                              : tr(
                                  'اختار ميعاد (اختياري)',
                                  'Choose a date and time (optional)',
                                )
                        : '${formatDate(_due!)} · ${formatTime(_due!)}',
                  ),
                ),
                if (_due != null)
                  TextButton(
                    onPressed: _saving
                        ? null
                        : () => setState(() => _due = null),
                    child: const NasehText('شيل الميعاد'),
                  ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _amount,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: InputDecoration(
                    labelText: nasehTranslate(
                      context,
                      'المبلغ المتوقع (اختياري)',
                    ),
                  ),
                  validator: (value) =>
                      value != null &&
                          value.trim().isNotEmpty &&
                          parsePiastres(value) == null
                      ? tr(
                          'اكتب مبلغ صحيح بأقل من 3 أرقام عشرية.',
                          'Enter a valid amount with up to two decimal places.',
                        )
                      : null,
                ),
                const SizedBox(height: 8),
                NasehSelectField<String>(
                  isExpanded: true,
                  menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
                  initialValue: _currency,
                  decoration: InputDecoration(
                    labelText: nasehTranslate(context, 'العملة'),
                  ),
                  items: [
                    for (final code in {'EGP', 'USD', 'EUR', 'SAR', _currency})
                      DropdownMenuItem(
                        value: code,
                        child: Text(currencyLabel(code)),
                      ),
                  ],
                  onChanged: _saving
                      ? null
                      : (value) => setState(() => _currency = value!),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(
                    _error!,
                    style: TextStyle(
                      color: context.tone(NasehColors.danger600),
                    ),
                  ),
                ],
                const SizedBox(height: 24),
                NasehButton(label: 'احفظ', loading: _saving, onPressed: _save),
                if (widget.editing != null) ...[
                  const SizedBox(height: 12),
                  NasehButton(
                    label: widget.editing!.completed
                        ? tr('رجّع لسه مخلصش', 'Mark as not done')
                        : tr('علّم كمكتمل', 'Mark as done'),
                    variant: NasehButtonVariant.secondary,
                    onPressed: _saving
                        ? null
                        : () => _run(
                            () => ref.read(organizerRepositoryProvider).update(
                              widget.editing!.id,
                              {'completed': !widget.editing!.completed},
                            ),
                          ),
                  ),
                  const SizedBox(height: 12),
                  NasehButton(
                    label: 'امسح',
                    icon: Lucide.trash,
                    variant: NasehButtonVariant.danger,
                    onPressed: _saving ? null : _delete,
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
