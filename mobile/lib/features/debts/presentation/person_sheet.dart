import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/debt_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/debt_form.dart';

/// Opens the sheet that edits [person]'s name, phone, aliases and note.
Future<void> showPersonSheet(BuildContext context, Person person) =>
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => PersonSheet(person: person),
    );

class PersonSheet extends ConsumerStatefulWidget {
  const PersonSheet({super.key, required this.person});

  final Person person;

  @override
  ConsumerState<PersonSheet> createState() => _PersonSheetState();
}

class _PersonSheetState extends ConsumerState<PersonSheet> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _aliases = TextEditingController();
  final _note = TextEditingController();

  String? _nameError;
  String? _serverError;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final form = PersonForm.editing(widget.person);
    _name.text = form.name;
    _phone.text = form.phone;
    _aliases.text = form.aliases;
    _note.text = form.note;
  }

  @override
  void dispose() {
    for (final controller in [_name, _phone, _aliases, _note]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final form = PersonForm(
      name: _name.text,
      phone: _phone.text,
      aliases: _aliases.text,
      note: _note.text,
    );
    final errors = validatePerson(form);
    setState(() {
      _nameError = errors[PersonField.name];
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      await ref
          .read(financeActionsProvider)
          .updatePerson(widget.person.id, toPersonBody(form));
      navigator.pop();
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
      child: FractionallySizedBox(
        heightFactor: 1,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
              child: Row(
                children: [
                  const Expanded(
                    child: Text('تعديل الشخص', style: NasehTextStyles.h2),
                  ),
                  IconButton(
                    tooltip: 'اقفل',
                    onPressed: () => Navigator.pop(context),
                    icon: const LucideIcon(Lucide.close),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                children: [
                  LabeledField(
                    label: 'الاسم',
                    controller: _name,
                    maxLength: 60,
                    error: _nameError,
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'رقم التليفون (اختياري)',
                    controller: _phone,
                    number: true,
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'أسماء تانية',
                    controller: _aliases,
                    helper: 'افصل بين الأسماء بفاصلة. بيساعدك تلاقيه في البحث.',
                  ),
                  const SizedBox(height: 16),
                  LabeledField(
                    label: 'ملاحظة (اختياري)',
                    controller: _note,
                    lines: 2,
                  ),
                  ErrorText(_serverError),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: NasehButton(
                label: 'احفظ',
                variant: NasehButtonVariant.brand,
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
