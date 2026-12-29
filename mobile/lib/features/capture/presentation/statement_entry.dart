import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/application/finance_providers.dart';
import '../data/capture_repository.dart';
import 'capture_views.dart';
import '../../../core/format/format.dart';

const maxStatementFileBytes = 4 * 1024 * 1024;

/// Reads only the header for column selection. The server validates all rows.
List<String> csvHeader(String csv) {
  final fields = <String>[];
  var field = StringBuffer();
  var quoted = false;
  final text = csv.replaceFirst('\uFEFF', '');
  for (var i = 0; i < text.length; i++) {
    final char = text[i];
    if (quoted) {
      if (char == '"' && i + 1 < text.length && text[i + 1] == '"') {
        field.write('"');
        i++;
      } else if (char == '"') {
        quoted = false;
      } else {
        field.write(char);
      }
    } else if (char == '"' && field.isEmpty) {
      quoted = true;
    } else if (char == ',') {
      fields.add(field.toString().trim());
      field = StringBuffer();
      if (fields.length >= 50) return const [];
    } else if (char == '\n' || char == '\r') {
      break;
    } else {
      field.write(char);
    }
  }
  if (quoted) return const [];
  fields.add(field.toString().trim());
  return fields.length < 2 ? const [] : fields;
}

class StatementEntry extends ConsumerStatefulWidget {
  const StatementEntry({super.key, this.bank});
  final String? bank;

  @override
  ConsumerState<StatementEntry> createState() => _StatementEntryState();
}

class _StatementEntryState extends ConsumerState<StatementEntry> {
  final _csv = TextEditingController();
  StatementFile? _file;
  String? _pdfText;
  bool _extracted = false;
  bool _extractConsent = false;
  String? _account;
  int? _dateColumn;
  int? _amountColumn;
  int? _titleColumn;
  bool _positiveIsIncome = true;
  bool _consent = false;
  bool _busy = false;
  bool _picking = false;
  String? _error;

  bool get _needsExtraction =>
      _file != null && _file!.format != 'CSV' && !_extracted;

  @override
  void dispose() {
    _csv.dispose();
    super.dispose();
  }

  Future<void> _pickFile() async {
    if (_picking || _busy) return;
    setState(() {
      _picking = true;
      _error = null;
    });
    try {
      final file = await const NativeCaptureBridge().pickStatement();
      if (!mounted || file == null) return;
      if (file.bytes.isEmpty ||
          file.bytes.length > maxStatementFileBytes ||
          !const {'CSV', 'PDF', 'XLSX'}.contains(file.format)) {
        setState(
          () => _error = tr(
            'اختار ملف CSV أو PDF أو XLSX حجمه 4 ميجابايت أو أقل.',
            'Choose a CSV, PDF, or XLSX file up to 4 MB.',
          ),
        );
        return;
      }
      final csv = file.format == 'CSV' ? utf8.decode(file.bytes) : '';
      if (csv.length > 60000) {
        setState(
          () => _error = tr(
            'بيانات CSV أكبر من الحد المسموح وهو 60000 حرف.',
            'The CSV data exceeds the 60,000-character limit.',
          ),
        );
        return;
      }
      setState(() {
        _file = file;
        _pdfText = null;
        _extracted = false;
        _extractConsent = false;
        _csv.text = csv;
        _dateColumn = null;
        _amountColumn = null;
        _titleColumn = null;
        _consent = false;
      });
    } on PlatformException {
      if (mounted) {
        setState(
          () => _error = tr(
            'تعذر اختيار الملف. اختار ملفًا مدعومًا أو الصق CSV.',
            'Could not choose the file. Choose a supported file or paste CSV.',
          ),
        );
      }
    } on FormatException {
      if (mounted) {
        setState(
          () => _error = tr(
            'ملف CSV لازم يكون بترميز UTF-8.',
            'The CSV file must use UTF-8 encoding.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  static String _csvFromRows(List<List<String>> rows) => rows
      .map(
        (row) => row.map((cell) => '"${cell.replaceAll('"', '""')}"').join(','),
      )
      .join('\n');

  Future<void> _extract() async {
    final file = _file;
    if (file == null || !_needsExtraction || _busy) return;
    if (!_extractConsent) {
      setState(
        () => _error = tr(
          'وافق على إرسال الملف للاستخراج الأول.',
          'Agree to send the file for extraction first.',
        ),
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await ref
          .read(captureRepositoryProvider)
          .extractStatement(
            format: file.format,
            base64: base64Encode(file.bytes),
          );
      if (!mounted) return;
      final csv = result.rows == null ? '' : _csvFromRows(result.rows!);
      if (csv.length > 60000 ||
          (csv.isEmpty && (result.text?.trim().isEmpty ?? true))) {
        setState(
          () => _error = tr(
            'مفيش بيانات قابلة للمراجعة أو النص أكبر من الحد المسموح.',
            'There’s no reviewable data, or the text exceeds the allowed limit.',
          ),
        );
        return;
      }
      setState(() {
        _csv.text = csv;
        _pdfText = result.text;
        _extracted = true;
        _extractConsent = false;
        _consent = false;
        _dateColumn = null;
        _amountColumn = null;
        _titleColumn = null;
      });
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    final accounts = ref.read(accountsProvider).value?.accounts ?? [];
    final account = accounts
        .where((a) => a.id == _account && !a.archived)
        .firstOrNull;
    final columns = [
      _dateColumn,
      _amountColumn,
      if (_titleColumn != null) _titleColumn,
    ];
    if (account == null ||
        _dateColumn == null ||
        _amountColumn == null ||
        columns.toSet().length != columns.length ||
        !_consent ||
        _csv.text.length > 60000) {
      setState(
        () => _error = tr(
          'اختار الحساب والأعمدة المختلفة ووافق على الإرسال.',
          'Choose the account and columns, then agree to send.',
        ),
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await ref.read(captureRepositoryProvider).statement({
        'csv': _csv.text,
        'accountId': account.id,
        'currency': account.currency,
        'columns': {
          'date': _dateColumn,
          'amount': _amountColumn,
          if (_titleColumn != null) 'title': _titleColumn,
        },
        'positiveIsIncome': _positiveIsIncome,
      });
      if (!mounted) return;
      ref.invalidate(captureCandidatesProvider);
      Navigator.of(context).pop<({int fresh, int duplicates})>((
        fresh: result.items.length,
        duplicates: result.duplicates,
      ));
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider);
    final header = csvHeader(_csv.text);
    List<DropdownMenuItem<int>> options() => [
      for (final (index, label) in header.indexed)
        DropdownMenuItem(value: index, child: Text('${index + 1} · $label')),
    ];
    return CapturePage(
      title: 'استيراد كشف الحساب',
      footer: NasehButton(
        label: _needsExtraction
            ? tr('استخرج بيانات الملف', 'Extract file data')
            : tr('تحقق من الكشف', 'Review statement'),
        loading: _busy,
        onPressed: _needsExtraction ? _extract : _submit,
      ),
      children: [
        CaptureNotice(
          tr(
            'اختار ملفًا حتى 4 ميبيبايت أو الصق CSV. الإرسال للخادم بعد موافقتك.',
            'Choose a file up to 4 MB or paste CSV. It will be sent to the server after you agree.',
          ),
        ),
        if (widget.bank != null)
          Text(
            tr('البنك · ${widget.bank}', 'Bank · ${widget.bank}'),
            style: NasehType.bodyStrong,
          ),
        OutlinedButton(
          onPressed: _picking || _busy ? null : _pickFile,
          child: const NasehText('اختار ملف كشف الحساب'),
        ),
        if (_file != null)
          NasehCard(
            child: Row(
              children: [
                Expanded(
                  child: Text(joinDetails([_file!.name, _file!.format])),
                ),
                TextButton(
                  onPressed: _busy
                      ? null
                      : () => setState(() {
                          _file = null;
                          _pdfText = null;
                          _extracted = false;
                          _extractConsent = false;
                          _csv.clear();
                          _dateColumn = null;
                          _amountColumn = null;
                          _titleColumn = null;
                          _consent = false;
                        }),
                  child: const NasehText('إزالة'),
                ),
              ],
            ),
          ),
        if (_needsExtraction)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: _extractConsent,
            onChanged: (value) =>
                setState(() => _extractConsent = value ?? false),
            title: const NasehText('أوافق على إرسال الملف لاستخراج البيانات'),
          ),
        if (_pdfText != null) ...[
          const SectionHeader(title: 'النص المستخرج من PDF'),
          NasehCard(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 180),
              child: SingleChildScrollView(child: SelectableText(_pdfText!)),
            ),
          ),
          CaptureNotice(
            tr(
              'راجع النص واكتب بيانات CSV بعناوين الأعمدة أدناه.',
              'Review the text and enter CSV data using the column headers below.',
            ),
          ),
        ],
        if (!_needsExtraction) ...[
          TextField(
            controller: _csv,
            maxLength: 60000,
            maxLines: 5,
            textDirection: TextDirection.ltr,
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'بيانات CSV'),
              alignLabelWithHint: true,
            ),
            onChanged: (_) => setState(() {
              if (_file?.format == 'CSV') _file = null;
              _consent = false;
              _dateColumn = null;
              _amountColumn = null;
              _titleColumn = null;
            }),
          ),
          if (accounts.hasError)
            CaptureNotice(errorMessage(accounts.error!))
          else if (accounts.value == null)
            const Center(child: CircularProgressIndicator())
          else
            NasehSelectField<String>(
              initialValue: _account,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'حساب كشف الحساب'),
              ),
              items: [
                for (final a in accounts.value!.accounts.where(
                  (a) => !a.archived,
                ))
                  DropdownMenuItem(
                    value: a.id,
                    child: Text(joinDetails([a.name, a.currency])),
                  ),
              ],
              onChanged: (value) => setState(() => _account = value),
            ),
          if (header.isNotEmpty) ...[
            NasehSelectField<int>(
              key: ValueKey('date${header.join('|')}'),
              initialValue: _dateColumn,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'عمود التاريخ (YYYY-MM-DD)'),
              ),
              items: options(),
              onChanged: (value) => setState(() => _dateColumn = value),
            ),
            NasehSelectField<int>(
              key: ValueKey('amount${header.join('|')}'),
              initialValue: _amountColumn,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'عمود المبلغ'),
              ),
              items: options(),
              onChanged: (value) => setState(() => _amountColumn = value),
            ),
            NasehSelectField<int>(
              key: ValueKey('title${header.join('|')}'),
              initialValue: _titleColumn,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'عمود الوصف (اختياري)'),
              ),
              items: options(),
              onChanged: (value) => setState(() => _titleColumn = value),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: _positiveIsIncome,
              title: const NasehText('المبلغ الموجب دخل'),
              onChanged: (value) => setState(() => _positiveIsIncome = value),
            ),
          ],
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: _consent,
            onChanged: (value) => setState(() => _consent = value ?? false),
            title: const NasehText('أوافق على إرسال CSV للمراجعة'),
          ),
        ],
        if (_error != null)
          Text(
            _error!,
            style: NasehType.body.copyWith(
              color: context.tone(NasehColors.danger600),
            ),
          ),
      ],
    );
  }
}
