import '../../../core/widgets/naseh_select_field.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/data/finance_models.dart';
import '../../record/application/record_form.dart';
import '../data/draft_catalog.dart';
import '../data/transaction_drafts.dart';

/// Creates a local draft using the last account and category list from the API.
class DraftEditor extends ConsumerStatefulWidget {
  const DraftEditor({super.key, required this.userId, required this.catalog});
  final String userId;
  final DraftCatalog catalog;

  @override
  ConsumerState<DraftEditor> createState() => _DraftEditorState();
}

class _DraftEditorState extends ConsumerState<DraftEditor> {
  RecordType _type = RecordType.expense;
  String _account = '';
  String _destination = '';
  String _category = '';
  DateTime _date = DateTime.now();
  final _amount = TextEditingController();
  final _toAmount = TextEditingController();
  final _fee = TextEditingController();
  final _title = TextEditingController();
  final _note = TextEditingController();
  bool _saving = false;
  String? _error;

  String _text(String ar, String en) =>
      Localizations.localeOf(context).languageCode == 'en' ? en : ar;
  DraftAccount? _findAccount(String id) =>
      widget.catalog.accounts.where((a) => a.id == id).firstOrNull;
  DraftCategory? get _selectedCategory =>
      widget.catalog.categories.where((c) => c.id == _category).firstOrNull;
  bool get _needsToAmount =>
      _type == RecordType.transfer &&
      _findAccount(_account) != null &&
      _findAccount(_destination) != null &&
      _findAccount(_account)!.currency != _findAccount(_destination)!.currency;

  @override
  void dispose() {
    for (final controller in [_amount, _toAmount, _fee, _title, _note]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2000),
      lastDate: now,
    );
    if (date != null && mounted) {
      setState(
        () => _date = DateTime(
          date.year,
          date.month,
          date.day,
          _date.hour,
          _date.minute,
        ),
      );
    }
  }

  Future<void> _save() async {
    if (_saving) return;
    final session = ref.read(sessionProvider).value;
    if (session is! SignedIn || session.me.user.id != widget.userId) return;
    final form = RecordForm(
      type: _type,
      occurredAt: _date,
      amount: _amount.text,
      accountId: _account,
      toAccountId: _destination,
      toAmount: _toAmount.text,
      fee: _fee.text,
      categoryId: _category,
      title: _title.text,
      note: _note.text,
    );
    final errors = validateRecord(form, needsToAmount: _needsToAmount);
    if (errors.isNotEmpty) {
      setState(
        () => _error = _text(
          'راجع المبلغ والحساب والفئة أو حساب التحويل والرسوم.',
          'Check the amount, account, category or transfer destination and fee.',
        ),
      );
      return;
    }
    final body = toCreateBody(form, needsToAmount: _needsToAmount);
    final source = _findAccount(_account)!;
    final typeName = switch (_type) {
      RecordType.expense => _text('مصروف', 'Expense'),
      RecordType.income => _text('دخل', 'Income'),
      RecordType.transfer => _text('تحويل', 'Transfer'),
    };
    final summary = [
      '$typeName · ${formatMoney(body['amount']! as int, currency: source.currency)}',
      '${_text('الحساب', 'Account')}: ${source.name}',
      if (_type == RecordType.transfer) ...[
        '${_text('إلى', 'To')}: ${_findAccount(_destination)!.name}',
        '${_text('الرسوم', 'Fee')}: ${formatMoney(body['fee']! as int, currency: source.currency)}',
        if (_needsToAmount)
          '${_text('المبلغ المستلم', 'Received')}: ${formatMoney(body['toAmount']! as int, currency: _findAccount(_destination)!.currency)}',
      ] else
        '${_text('الفئة', 'Category')}: ${_selectedCategory!.name}',
      '${_text('التاريخ', 'Date')}: ${DateFormat('yyyy-MM-dd HH:mm').format(_date)}',
      if (_title.text.trim().isNotEmpty) _title.text.trim(),
      if (_note.text.trim().isNotEmpty) _note.text.trim(),
    ].join('\n');
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(transactionDraftStoreProvider)
          .add(widget.userId, body, summary);
      if (mounted) Navigator.of(context).pop(true);
    } on Object {
      if (mounted) {
        setState(
          () => _error = _text(
            'تعذّر حفظ المسودة على الجهاز.',
            'Could not save the draft on this device.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider).value;
    if (session is! SignedIn || session.me.user.id != widget.userId) {
      return const SizedBox.shrink();
    }
    final categories = widget.catalog.categories
        .where(
          (c) =>
              c.kind ==
              (_type == RecordType.income
                  ? CategoryKind.income
                  : CategoryKind.expense),
        )
        .toList();
    return Scaffold(
      appBar: NasehAppBar(title: _text('مسودة جديدة', 'New draft')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text(
            _text(
              'الحفظ على الجهاز فقط. راجع المسودة قبل إرسالها.',
              'Saved on this device only. Review the draft before sending.',
            ),
          ),
          const SizedBox(height: 16),
          NasehSelectField<RecordType>(
            isExpanded: true,
            menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
            initialValue: _type,
            decoration: InputDecoration(labelText: _text('النوع', 'Type')),
            items: [
              for (final type in RecordType.values)
                DropdownMenuItem(
                  value: type,
                  child: Text(switch (type) {
                    RecordType.expense => _text('مصروف', 'Expense'),
                    RecordType.income => _text('دخل', 'Income'),
                    RecordType.transfer => _text('تحويل', 'Transfer'),
                  }),
                ),
            ],
            onChanged: (type) => setState(() {
              _type = type!;
              _category = '';
              _destination = '';
            }),
          ),
          const SizedBox(height: 12),
          NasehSelectField<String>(
            isExpanded: true,
            menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
            initialValue: _account.isEmpty ? null : _account,
            decoration: InputDecoration(labelText: _text('الحساب', 'Account')),
            items: [
              for (final a in widget.catalog.accounts)
                DropdownMenuItem(
                  value: a.id,
                  child: Text('${a.name} · ${a.currency}'),
                ),
            ],
            onChanged: (id) => setState(() {
              _account = id!;
              _destination = '';
            }),
          ),
          const SizedBox(height: 12),
          if (_type == RecordType.transfer)
            NasehSelectField<String>(
              isExpanded: true,
              menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
              key: ValueKey(_account),
              initialValue: _destination.isEmpty ? null : _destination,
              decoration: InputDecoration(
                labelText: _text('إلى حساب', 'Destination account'),
              ),
              items: [
                for (final a in widget.catalog.accounts)
                  if (a.id != _account)
                    DropdownMenuItem(
                      value: a.id,
                      child: Text('${a.name} · ${a.currency}'),
                    ),
              ],
              onChanged: (id) => setState(() => _destination = id!),
            )
          else
            NasehSelectField<String>(
              isExpanded: true,
              menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
              key: ValueKey(_type),
              initialValue: _category.isEmpty ? null : _category,
              decoration: InputDecoration(
                labelText: _text('الفئة', 'Category'),
              ),
              items: [
                for (final c in categories)
                  DropdownMenuItem(value: c.id, child: Text(c.name)),
              ],
              onChanged: (id) => setState(() => _category = id!),
            ),
          const SizedBox(height: 12),
          TextField(
            controller: _amount,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(labelText: _text('المبلغ', 'Amount')),
          ),
          if (_type == RecordType.transfer) ...[
            const SizedBox(height: 12),
            TextField(
              controller: _fee,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                labelText: _text('رسوم التحويل', 'Transfer fee'),
              ),
            ),
            if (_needsToAmount) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _toAmount,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: _text('المبلغ المستلم', 'Received amount'),
                ),
              ),
            ],
          ],
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: _pickDate,
            child: Text(DateFormat('yyyy-MM-dd').format(_date)),
          ),
          TextField(
            controller: _title,
            maxLength: 60,
            decoration: InputDecoration(labelText: _text('الاسم', 'Title')),
          ),
          TextField(
            controller: _note,
            maxLength: 280,
            decoration: InputDecoration(labelText: _text('ملاحظة', 'Note')),
          ),
          if (_error != null) Text(_error!),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _saving ? null : _save,
            child: Text(_text('احفظ المسودة', 'Save draft')),
          ),
        ],
      ),
    );
  }
}
