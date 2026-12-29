import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../data/capture_models.dart';
import '../data/capture_repository.dart';
import 'capture_views.dart';
import '../../../core/format/format.dart';

/// Recognized text stays local until the user submits structured fields.
class CaptureEditor extends ConsumerStatefulWidget {
  const CaptureEditor({
    super.key,
    required this.source,
    this.draft,
    this.categoryId,
    this.rawText,
    this.smsPreview,
    this.receiptSuggestion,
    this.smsSender,
    this.smsReceivedAt,
    this.onSaved,
  });

  final CaptureSource source;
  final CaptureDraft? draft;
  final String? categoryId;
  final String? rawText;
  final SmsPreviewCandidate? smsPreview;
  final ReceiptSuggestion? receiptSuggestion;
  final String? smsSender;
  final DateTime? smsReceivedAt;
  final ValueChanged<CaptureDraft>? onSaved;

  @override
  ConsumerState<CaptureEditor> createState() => _CaptureEditorState();
}

class _CaptureEditorState extends ConsumerState<CaptureEditor> {
  late final _raw = TextEditingController(text: widget.rawText ?? '');
  late final _title = TextEditingController(
    text:
        widget.draft?.title ??
        widget.smsPreview?.title ??
        widget.receiptSuggestion?.merchant?.value ??
        '',
  );
  late final _suggestedTitle = _title.text;
  String get _suggestedAmountText {
    final total = widget.receiptSuggestion?.total;
    return total == null ? '' : toInputText(total.value);
  }

  late final _amount = TextEditingController(
    text: widget.draft != null
        ? toInputText(widget.draft!.amount)
        : widget.smsPreview == null
        ? _suggestedAmountText
        : toInputText(widget.smsPreview!.amount),
  );
  late final _sender = TextEditingController(
    text:
        widget.draft?.sender ??
        widget.smsPreview?.sender ??
        widget.smsSender ??
        '',
  );
  late bool _income =
      widget.draft?.income ??
      widget.smsPreview?.income ??
      widget.receiptSuggestion?.income ??
      false;
  late String? _accountId = widget.draft?.accountId;
  late String? _categoryId = widget.categoryId;
  late DateTime _date =
      widget.draft?.occurredAt ??
      widget.smsPreview?.occurredAt ??
      widget.receiptSuggestion?.date?.value ??
      widget.smsReceivedAt?.toLocal() ??
      DateTime.now();
  late final _suggestedDate = widget.receiptSuggestion?.date?.value;
  bool _consent = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _amount.dispose();
    _sender.dispose();
    _raw.dispose();
    super.dispose();
  }

  String? _hint(Suggested<Object>? suggestion, bool unchanged) {
    if (suggestion == null || !unchanged) return null;
    return suggestion.uncertain
        ? tr(
            'اقتراح غير مؤكد — راجعه قبل الإرسال',
            'Uncertain suggestion — review before sending',
          )
        : tr(
            'اقتراح — راجعه قبل الإرسال',
            'Suggestion — review before sending',
          );
  }

  Future<void> _pickDate() async {
    final date = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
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

  Future<void> _save(List<Account> accounts) async {
    final amount = parsePiastres(_amount.text);
    final account = accounts.where((a) => a.id == _accountId).firstOrNull;
    if (amount == null ||
        account == null ||
        (widget.source == CaptureSource.sms && _sender.text.trim().isEmpty) ||
        (widget.draft == null && !_consent) ||
        (widget.draft != null && _categoryId == null)) {
      setState(
        () => _error = tr(
          'كمّل البيانات المطلوبة وراجعها الأول.',
          'Complete the required details and review them first.',
        ),
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final repo = ref.read(captureRepositoryProvider);
      CaptureDraft? saved;
      if (widget.draft == null) {
        final result = await repo.stage({
          'source': widget.source.api,
          'type': _income ? 'INCOME' : 'EXPENSE',
          'amount': amount,
          'currency': account.currency,
          'accountId': account.id,
          'occurredAt': _date.toUtc().toIso8601String(),
          if (_title.text.trim().isNotEmpty) 'title': _title.text.trim(),
          if (widget.source == CaptureSource.sms) 'sender': _sender.text.trim(),
          if (widget.smsPreview != null)
            'externalId': widget.smsPreview!.externalId,
        });
        if (result.items.isNotEmpty) saved = result.items.first;
        if (saved == null && mounted) {
          setState(() {
            _busy = false;
            _error = tr(
              'العملية دي مضافة قبل كده.',
              'This transaction was already added.',
            );
          });
          return;
        }
      } else {
        saved = await repo.confirm(
          widget.draft!.id,
          CaptureEdit(
            title: _title.text,
            amount: amount,
            income: _income,
            categoryId: _categoryId,
            accountId: account.id,
            occurredAt: _date,
          ),
        );
        if (mounted) ref.read(financeActionsProvider).refreshFinance();
      }
      if (!mounted) return;
      ref.invalidate(captureCandidatesProvider);
      if (saved != null) widget.onSaved?.call(saved);
      Navigator.of(context).pop(saved);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<void> _dismiss() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const NasehText('تجاهل العملية؟'),
        content: const NasehText('العملية دي مش هتتسجل في حسابك.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('رجوع'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('تجاهل'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(captureRepositoryProvider).dismiss(widget.draft!.id);
      if (!mounted) return;
      ref.invalidate(captureCandidatesProvider);
      Navigator.of(context).pop(widget.draft);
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
    final categories = ref.watch(categoriesProvider);
    final loaded = accounts.value?.accounts;
    final cats = categories.value;
    final failure = accounts.error ?? categories.error;
    if (loaded == null || cats == null) {
      return CapturePage(
        title: 'راجع البيانات',
        children: [
          if (failure != null)
            CaptureNotice(errorMessage(failure))
          else
            const Center(child: CircularProgressIndicator()),
          if (failure != null)
            TextButton(
              onPressed: () {
                ref
                  ..invalidate(accountsProvider)
                  ..invalidate(categoriesProvider);
              },
              child: const NasehText('جرّب تاني'),
            ),
        ],
      );
    }
    final draft = widget.draft;
    final available = loaded
        .where(
          (a) =>
              !a.archived &&
              (draft == null || a.currency == draft.currency) &&
              (widget.smsPreview == null ||
                  a.currency == widget.smsPreview!.currency),
        )
        .toList();
    final selected = available.any((a) => a.id == _accountId)
        ? _accountId
        : null;
    final visibleCategories = cats
        .where(
          (c) =>
              !c.archived &&
              c.kind == (_income ? CategoryKind.income : CategoryKind.expense),
        )
        .toList();
    final selectedCategory = visibleCategories.any((c) => c.id == _categoryId)
        ? _categoryId
        : null;
    return CapturePage(
      title: draft == null
          ? tr('إدخال البيانات', 'Enter details')
          : tr('راجع العملية', 'Review transaction'),
      footer: NasehButton(
        label: draft == null
            ? tr('أرسل للمراجعة', 'Send for review')
            : tr('سجّل العملية', 'Record transaction'),
        icon: Lucide.check,
        loading: _busy,
        onPressed: () => _save(available),
      ),
      children: [
        CaptureNotice(
          widget.smsPreview != null
              ? tr(
                  'راجع اقتراح المعاينة وعدّل البيانات قبل إرسالها للمراجعة.',
                  'Review the suggested details and edit them before sending for review.',
                )
              : draft == null
              ? tr(
                  'اكتب البيانات بنفسك. هتستنى في قايمة المراجعة، ومش هتتسجل غير لما توافق عليها.',
                  'Enter the details yourself. With your consent, we will send them for review without recording a transaction.',
                )
              : tr(
                  'راجع البيانات واختر الفئة والحساب قبل تسجيل العملية.',
                  'Review the details and choose a category and account before recording the transaction.',
                ),
        ),
        if (widget.rawText != null)
          TextField(
            controller: _raw,
            maxLines: 5,
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'النص للمراجعة'),
              helperText: nasehTranslate(
                context,
                'النص للمراجعة فقط. مش هيتبعت مع بيانات العملية.',
              ),
            ),
          ),
        NasehSelectField<bool>(
          initialValue: _income,
          decoration: InputDecoration(
            labelText: nasehTranslate(context, 'نوع العملية'),
          ),
          items: const [
            DropdownMenuItem(value: false, child: NasehText('مصروف')),
            DropdownMenuItem(value: true, child: NasehText('دخل')),
          ],
          onChanged: (value) => setState(() {
            _income = value!;
            _categoryId = null;
          }),
        ),
        TextField(
          controller: _title,
          maxLength: 60,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: nasehTranslate(context, 'وصف العملية'),
            helperText: _hint(
              widget.receiptSuggestion?.merchant,
              _title.text == _suggestedTitle,
            ),
          ),
        ),
        TextField(
          controller: _amount,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: nasehTranslate(context, 'المبلغ'),
            helperText: _hint(
              widget.receiptSuggestion?.total,
              _amount.text == _suggestedAmountText,
            ),
          ),
        ),
        if (widget.source == CaptureSource.sms)
          TextField(
            controller: _sender,
            maxLength: 80,
            readOnly: draft != null || widget.smsPreview != null,
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'اسم مرسل رسالة البنك'),
            ),
          ),
        NasehSelectField<String>(
          initialValue: selected,
          decoration: InputDecoration(
            labelText: nasehTranslate(context, 'الحساب'),
          ),
          items: [
            for (final a in available)
              DropdownMenuItem(
                value: a.id,
                child: Text(joinDetails([a.name, a.currency])),
              ),
          ],
          onChanged:
              draft?.source == CaptureSource.statement &&
                  draft?.accountId != null
              ? null
              : (value) => setState(() => _accountId = value),
        ),
        if (available.isEmpty)
          const CaptureNotice(
            'مفيش حساب نشط بالعملة المطلوبة. ضيف حساب الأول.',
          ),
        if (draft != null)
          NasehSelectField<String>(
            key: ValueKey(_income),
            initialValue: selectedCategory,
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'الفئة'),
            ),
            items: [
              for (final c in visibleCategories)
                DropdownMenuItem(value: c.id, child: Text(c.ref.name)),
            ],
            onChanged: (value) => setState(() => _categoryId = value),
          ),
        OutlinedButton(
          onPressed: _pickDate,
          child: Text(formatPattern('d MMMM y', _date)),
        ),
        if (_hint(widget.receiptSuggestion?.date, _date == _suggestedDate)
            case final hint?)
          NasehText(
            hint,
            style: NasehType.body.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        if (draft == null)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: _consent,
            onChanged: (value) => setState(() => _consent = value ?? false),
            title: const NasehText(
              'أوافق على إرسال البيانات المكتوبة للمراجعة',
            ),
          ),
        if (draft != null)
          TextButton(
            onPressed: _busy ? null : _dismiss,
            child: const NasehText('تجاهل العملية'),
          ),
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
