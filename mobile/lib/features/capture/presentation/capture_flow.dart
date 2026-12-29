import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../data/capture_models.dart';
import '../data/capture_repository.dart';
import '../data/media_repository.dart';
import 'bank_sms_scan.dart';
import 'capture_editor.dart';
import 'capture_views.dart';
import 'statement_entry.dart';
import 'receipt_camera_screen.dart';
import 'voice_recorder_sheet.dart';

Map<CaptureSource, String> get captureLabels => {
  CaptureSource.voice: tr('سجّل بصوتك', 'Record with voice'),
  CaptureSource.receipt: tr('تصوير الإيصال', 'Scan receipt'),
  CaptureSource.sms: tr('مراجعة رسايل البنك', 'Review bank messages'),
  CaptureSource.statement: tr('استيراد كشف حساب', 'Import a statement'),
};

const captureIcons = {
  CaptureSource.voice: Lucide.mic,
  CaptureSource.receipt: Lucide.camera,
  CaptureSource.sms: Lucide.sms,
  CaptureSource.statement: Lucide.upload,
};

Future<void> openCapture(BuildContext context, [CaptureSource? source]) async {
  await Navigator.of(context, rootNavigator: true).push<void>(
    MaterialPageRoute(
      builder: (_) =>
          source == null ? const CaptureHub() : CaptureFlow(source: source),
    ),
  );
}

/// Opens a user-shared message for local editing. Nothing is submitted on entry.
Future<void> openSharedCapture(BuildContext context, String text) async {
  if (text.trim().isEmpty) return;
  final navigator = Navigator.of(context, rootNavigator: true);
  final draft = await navigator.push<CaptureDraft>(
    MaterialPageRoute(
      builder: (_) => CaptureEditor(source: CaptureSource.sms, rawText: text),
    ),
  );
  if (draft != null && navigator.mounted) {
    await navigator.push<CaptureDraft>(
      MaterialPageRoute(
        builder: (_) => CaptureEditor(source: CaptureSource.sms, draft: draft),
      ),
    );
  }
}

class CaptureHub extends StatelessWidget {
  const CaptureHub({super.key});

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'التسجيل الذكي',
    children: [
      CaptureNotice(
        tr(
          'راجع كل عملية بنفسك قبل ما تتسجل في حسابك.',
          'Review each transaction yourself before it’s added to your account.',
        ),
      ),
      for (final source in CaptureSource.values)
        NasehCard(
          onTap: () => openCapture(context, source),
          child: Row(
            spacing: 12,
            children: [
              LucideIcon(
                captureIcons[source]!,
                color: NasehPalette.of(context).brandInk,
              ),
              Expanded(
                child: Text(
                  captureLabels[source]!,
                  style: NasehType.bodyStrong,
                ),
              ),
              LucideIcon(forwardChevron(context)),
            ],
          ),
        ),
    ],
  );
}

class CaptureFlow extends ConsumerStatefulWidget {
  const CaptureFlow({super.key, required this.source});
  final CaptureSource source;

  @override
  ConsumerState<CaptureFlow> createState() => _CaptureFlowState();
}

class _CaptureFlowState extends ConsumerState<CaptureFlow> {
  int _duplicates = 0;
  int? _imported;
  String? _bank;
  String? _importBank;
  bool _nativeBusy = false;
  String? _transcript;
  ReceiptSuggestion? _voiceSuggestion;

  @override
  void initState() {
    super.initState();
    if (widget.source == CaptureSource.receipt) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _captureReceipt();
      });
    }
  }

  void _notice(String message) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<bool> _agree(String title, String body) async {
    final consent = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: NasehText(title),
        content: NasehText(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('رجوع'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('ابدأ'),
          ),
        ],
      ),
    );
    return consent == true && mounted;
  }

  Future<void> _captureVoice() async {
    if (_nativeBusy) return;
    final agreed = await _agree(
      'التسجيل الصوتي',
      'هنطلب إذن الميكروفون. تسجيلك بيتبعت لخدمة ناصح وبيقراه مزوّد ذكاء اصطناعي عشان يتحوّل لنص وتتجهّز العملية، ومش بنحتفظ بالتسجيل بعد القراءة. توافق تبدأ؟',
    );
    if (!agreed || !mounted) return;
    final outcome = await recordVoice(context);
    if (!mounted || outcome == null) return;
    switch (outcome.kind) {
      case VoiceOutcomeKind.reading:
        final reading = outcome.reading!;
        if (reading.transcript.trim().isEmpty) {
          _notice(
            tr(
              'مسمعناش كلام واضح. جرّب تاني.',
              'We couldn’t hear that clearly. Try again.',
            ),
          );
          return;
        }
        setState(() {
          _transcript = reading.transcript;
          _voiceSuggestion = reading.suggestion;
        });
      case VoiceOutcomeKind.denied:
        _notice(
          tr(
            'الإذن مرفوض. تقدر تدخل البيانات يدويًا.',
            'Permission denied. You can enter the details manually.',
          ),
        );
      case VoiceOutcomeKind.failed:
        _notice(outcome.message!);
    }
  }

  Future<void> _captureReceipt() async {
    if (_nativeBusy) return;
    final bytes = await Navigator.of(context).push<Uint8List>(
      MaterialPageRoute(builder: (_) => const ReceiptCameraScreen()),
    );
    if (bytes == null || !mounted) return;
    final agreed = await _agree(
      'تصوير الإيصال',
      'صورة الإيصال هتتبعت لخدمة ناصح وبيقراها مزوّد ذكاء اصطناعي عشان تتجهّز العملية، ومش بنحتفظ بالصورة بعد القراءة. توافق تبدأ؟',
    );
    if (!agreed || !mounted) return;
    setState(() => _nativeBusy = true);
    try {
      final reading = await ref
          .read(mediaRepositoryProvider)
          .readReceipt(bytes);
      if (!mounted) return;
      setState(() => _nativeBusy = false);
      await _enter(
        reading.rawText.isEmpty ? null : reading.rawText,
        reading.suggestion,
      );
    } on PlatformException {
      if (mounted) {
        _notice(
          tr(
            'مقدرناش نفتح الكاميرا أو المعرض. جرّب تاني.',
            'We couldn’t open the camera or gallery. Try again.',
          ),
        );
      }
    } on Object catch (error) {
      if (!mounted) return;
      _notice(
        error is ApiException && error.code == 'PLAN_LIMIT_REACHED'
            ? tr(
                'قراءة الإيصال متاحة مع بريميوم. تقدر تسجّل بإيدك.',
                'Receipt reading is available with Premium. You can enter it manually.',
              )
            : tr(
                'خدمة قراءة الإيصال مش متاحة دلوقتي، جرّب بعد شوية أو سجّل بإيدك',
                'Receipt reading is unavailable right now. Try later or enter it manually.',
              ),
      );
    } finally {
      if (mounted) setState(() => _nativeBusy = false);
    }
  }

  /// Asks the server for editable suggestions; any failure means no hints.
  Future<ReceiptSuggestion?> _suggest(String? rawText) async {
    if (widget.source != CaptureSource.receipt || rawText == null) return null;
    try {
      return await ref.read(captureRepositoryProvider).previewReceipt(rawText);
    } on ApiException {
      return null;
    }
  }

  Future<void> _enter([String? rawText, ReceiptSuggestion? suggested]) async {
    final suggestion = suggested ?? await _suggest(rawText);
    if (!mounted) return;
    final draft = await Navigator.of(context).push<CaptureDraft>(
      MaterialPageRoute(
        builder: (_) => CaptureEditor(
          source: widget.source,
          rawText: rawText,
          receiptSuggestion: suggestion,
        ),
      ),
    );
    if (!mounted || draft == null) return;
    if (widget.source == CaptureSource.receipt ||
        widget.source == CaptureSource.sms) {
      await _review(draft, receiptText: rawText);
    }
  }

  Future<void> _review(
    CaptureDraft draft, {
    Category? category,
    String? receiptText,
  }) async {
    if (draft.source == CaptureSource.receipt) {
      await Navigator.of(context).push<void>(
        MaterialPageRoute(
          builder: (_) => _ReceiptReview(draft: draft, ocrText: receiptText),
        ),
      );
      return;
    }
    await Navigator.of(context).push<CaptureDraft>(
      MaterialPageRoute(
        builder: (_) => CaptureEditor(
          source: draft.source,
          draft: draft,
          categoryId: category?.id,
        ),
      ),
    );
  }

  Future<void> _statement() async {
    final result = await Navigator.of(context)
        .push<({int fresh, int duplicates})>(
          MaterialPageRoute(builder: (_) => StatementEntry(bank: _bank)),
        );
    if (mounted && result != null) {
      setState(() {
        _duplicates = result.duplicates;
        _imported = result.fresh;
        _importBank = _bank;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final source = widget.source;
    final candidates = ref.watch(captureCandidatesProvider(source));
    final categories = ref.watch(categoriesProvider);
    final drafts =
        candidates.value?.where((d) => d.source == source).toList() ?? [];
    final pending = drafts
        .where((d) => d.status == CaptureStatus.pending)
        .toList();
    final recorded = drafts
        .where((d) => d.status == CaptureStatus.confirmed)
        .toList();
    final summary = CaptureSummary(
      duplicates: _duplicates,
      imported: _imported,
      pending: pending,
      recorded: recorded,
    );
    final Widget view;
    if (source == CaptureSource.receipt) {
      view = ReceiptCameraView(
        onEnterText: _enter,
        onCapture: _captureReceipt,
        busy: _nativeBusy,
        onPending: pending.isEmpty ? null : () => _list(pending),
      );
    } else if (source == CaptureSource.voice) {
      view = VoiceCaptureView(
        onEnterText: () => _enter(_transcript, _voiceSuggestion),
        onCapture: _captureVoice,
        onCancel: () {
          if (_transcript == null) {
            Navigator.of(context).maybePop();
          } else {
            setState(() {
              _transcript = null;
              _voiceSuggestion = null;
            });
          }
        },
        busy: _nativeBusy,
        transcript: _transcript,
        drafts: pending,
        onReview: (d) => _review(d),
      );
    } else if (source == CaptureSource.statement) {
      view = StatementCaptureView(
        onUpload: _statement,
        selectedBank: _bank,
        importBank: _importBank,
        onBankSelected: (bank) => setState(() => _bank = bank),
        summary: pending.isEmpty && _imported == null ? null : summary,
        onConfirm: () => _list(pending),
      );
    } else {
      view = SmsReviewView(
        summary: summary,
        categories: categories.value ?? const [],
        onCategory: (draft, category) => _review(draft, category: category),
        onReview: (draft) => _review(draft),
      );
    }
    // Keep the entry action available even if loading saved reviews fails.
    if (candidates.hasError ||
        (source == CaptureSource.sms && categories.hasError)) {
      return CapturePage(
        title: captureLabels[source]!,
        children: [
          CaptureNotice(errorMessage(candidates.error ?? categories.error!)),
          TextButton(
            onPressed: () {
              ref
                ..invalidate(captureCandidatesProvider)
                ..invalidate(categoriesProvider);
            },
            child: const NasehText('جرّب تاني'),
          ),
          NasehButton(
            label: source == CaptureSource.statement
                ? tr('إدخال CSV', 'Import CSV')
                : tr('إدخال البيانات', 'Enter details'),
            onPressed: source == CaptureSource.statement ? _statement : _enter,
          ),
        ],
      );
    }
    if (source == CaptureSource.sms) {
      return Material(
        color: Theme.of(context).scaffoldBackgroundColor,
        child: Column(
          children: [
            Expanded(child: view),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (bankSmsScanAvailable)
                      NasehButton(
                        label: 'افحص رسائل مرسل محدد',
                        icon: Lucide.sms,
                        onPressed: () => Navigator.of(context).push<void>(
                          MaterialPageRoute(
                            builder: (_) => const BankSmsScanScreen(),
                          ),
                        ),
                      ),
                    TextButton(
                      onPressed: _enter,
                      child: const NasehText('أضف بيانات رسالة يدويًا'),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    }
    if (source == CaptureSource.voice && pending.isNotEmpty) {
      return Material(
        color: Theme.of(context).scaffoldBackgroundColor,
        child: Column(
          children: [
            Expanded(child: view),
            SafeArea(
              top: false,
              child: TextButton(
                onPressed: () => _list(pending),
                child: const NasehText('كل العمليات للمراجعة'),
              ),
            ),
          ],
        ),
      );
    }
    return view;
  }

  Future<void> _list(List<CaptureDraft> drafts) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) =>
            CaptureReviewList(drafts: drafts, onReview: (d) => _review(d)),
      ),
    );
  }
}

class CaptureReviewList extends StatelessWidget {
  const CaptureReviewList({
    super.key,
    required this.drafts,
    required this.onReview,
  });
  final List<CaptureDraft> drafts;
  final ValueChanged<CaptureDraft> onReview;

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'راجع العمليات',
    children: [
      for (final draft in drafts)
        NasehCard(
          child: CaptureRow(
            draft: draft,
            onTap: () {
              Navigator.of(context).pop();
              onReview(draft);
            },
          ),
        ),
    ],
  );
}

class _ReceiptReview extends ConsumerStatefulWidget {
  const _ReceiptReview({required this.draft, this.ocrText});
  final CaptureDraft draft;
  final String? ocrText;

  @override
  ConsumerState<_ReceiptReview> createState() => _ReceiptReviewState();
}

class _ReceiptReviewState extends ConsumerState<_ReceiptReview> {
  String? _categoryId;

  void _edit() {
    Navigator.of(context)
        .push<CaptureDraft>(
          MaterialPageRoute(
            builder: (_) => CaptureEditor(
              source: CaptureSource.receipt,
              draft: widget.draft,
              categoryId: _categoryId,
            ),
          ),
        )
        .then((saved) {
          if (saved != null && mounted) Navigator.of(context).pop();
        });
  }

  @override
  Widget build(BuildContext context) {
    final categories =
        (ref.watch(categoriesProvider).value ?? const <Category>[])
            .where(
              (category) =>
                  !category.archived &&
                  category.kind ==
                      (widget.draft.income
                          ? CategoryKind.income
                          : CategoryKind.expense),
            )
            .toList();
    return ReceiptReviewView(
      draft: widget.draft,
      ocrText: widget.ocrText,
      categories: categories,
      categoryId: _categoryId,
      onCategorySelected: (category) =>
          setState(() => _categoryId = category.id),
      onReview: _edit,
      onConfirm: _edit,
    );
  }
}
