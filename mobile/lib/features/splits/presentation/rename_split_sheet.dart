import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/split_models.dart';
import '../../record/presentation/record_fields.dart';
import '../../wealth/presentation/form_sheet.dart';

Future<void> showRenameSplitSheet(BuildContext context, SplitDetail split) =>
    showFormSheet<void>(context, (_) => _RenameSplitSheet(split: split));

class _RenameSplitSheet extends ConsumerStatefulWidget {
  const _RenameSplitSheet({required this.split});

  final SplitDetail split;

  @override
  ConsumerState<_RenameSplitSheet> createState() => _RenameSplitSheetState();
}

class _RenameSplitSheetState extends ConsumerState<_RenameSplitSheet> {
  late final _title = TextEditingController(text: widget.split.title);
  String? _error;
  String? _serverError;
  bool _saving = false;

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final title = _title.text.trim();
    setState(() {
      _error = title.isEmpty
          ? tr('اكتب اسم الفاتورة.', 'Enter the bill’s name.')
          : null;
      _serverError = null;
    });
    if (title.isEmpty) return;
    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      if (title != widget.split.title) {
        await ref
            .read(financeActionsProvider)
            .renameSplit(widget.split.id, title);
      }
      navigator.pop();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _serverError = error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) => FormSheet(
    title: tr('غيّر اسم الفاتورة', 'Rename bill'),
    submitLabel: tr('احفظ', 'Save'),
    saving: _saving,
    error: _serverError,
    fullHeight: false,
    onSubmit: _submit,
    children: [
      LabeledField(
        label: tr('اسم الفاتورة', 'Bill name'),
        controller: _title,
        maxLength: 60,
        error: _error,
      ),
    ],
  );
}
