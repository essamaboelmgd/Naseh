import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../data/capture_models.dart';
import '../data/capture_repository.dart';
import 'capture_editor.dart';
import 'capture_views.dart';
import 'sms_permission_help.dart';
import '../../../core/localization/app_language.dart';

bool get bankSmsScanAvailable =>
    !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

/// Messages stay in memory while this screen is open.
class BankSmsScanScreen extends StatefulWidget {
  const BankSmsScanScreen({super.key, this.scan, this.openSettings});

  final Future<List<BankSmsMessage>?> Function(String sender)? scan;

  /// Replaces the native call that opens the app's system settings.
  final Future<bool> Function()? openSettings;

  @override
  State<BankSmsScanScreen> createState() => _BankSmsScanScreenState();
}

class _BankSmsScanScreenState extends State<BankSmsScanScreen> {
  final _sender = TextEditingController();
  List<BankSmsMessage>? _messages;
  bool _busy = false;
  String? _error;
  bool _permissionDenied = false;

  @override
  void dispose() {
    _sender.dispose();
    super.dispose();
  }

  Future<void> _scan() async {
    final sender = _sender.text.trim();
    if (sender.isEmpty) {
      setState(
        () => _error = tr(
          'اكتب اسم مرسل البنك بالضبط.',
          'Enter the bank sender name exactly.',
        ),
      );
      return;
    }
    final consent = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const SizedBox(
          width: double.infinity,
          child: NasehText('فحص رسايل مرسل محدد', textAlign: TextAlign.center),
        ),
        content: Text(
          tr(
            'هنطلب إذن قراءة الرسائل لعرض أحدث 50 رسالة مطابقة لـ $sender على الجهاز. اختار الرسائل بنفسك للمراجعة.',
            'We ask to read messages to show the latest 50 from $sender on this phone. You choose which ones to review.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('رجوع'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('وافق وافحص'),
          ),
        ],
      ),
    );
    if (consent != true || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
      _permissionDenied = false;
      _messages = null;
    });
    try {
      final messages =
          await (widget.scan ?? const NativeCaptureBridge().readBankMessages)(
            sender,
          );
      if (!mounted) return;
      setState(() => _messages = messages);
    } on PlatformException catch (error) {
      if (!mounted) return;
      setState(() {
        _permissionDenied = error.code == 'permission_denied';
        _error = switch (error.code) {
          'permission_denied' => tr(
            'إذن قراءة الرسائل مرفوض. تقدر تدخل البيانات يدويًا.',
            'SMS access was denied. You can enter the details manually.',
          ),
          'unavailable' => tr(
            'فحص الرسائل غير متاح على الجهاز. استخدم المشاركة أو الإدخال اليدوي.',
            'SMS scanning is not available on this device. Share a message or enter the details manually.',
          ),
          'busy' => tr(
            'الفحص مشغول. جرّب تاني.',
            'A scan is already running. Try again.',
          ),
          'invalid_sender' => tr(
            'اسم المرسل غير صالح. راجعه وجرّب تاني.',
            'The sender name is invalid. Check it and try again.',
          ),
          _ => tr(
            'تعذر فحص الرسائل. جرّب تاني.',
            'Could not scan messages. Try again.',
          ),
        };
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _open(BankSmsMessage message) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(builder: (_) => _BankMessageReview(message: message)),
    );
  }

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'فحص رسايل البنك',
    footer: NasehButton(
      label: 'افحص رسائل المرسل',
      loading: _busy,
      onPressed: _scan,
    ),
    children: [
      const CaptureNotice(
        'اختار اسم مرسل واحد. الفحص اختياري وعلى الجهاز. الرسائل مش هتتبعت إلا بموافقتك لكل رسالة.',
      ),
      TextField(
        controller: _sender,
        maxLength: 80,
        readOnly: _busy,
        decoration: InputDecoration(
          labelText: nasehTranslate(context, 'اسم مرسل البنك'),
          helperText: nasehTranslate(
            context,
            'اكتب الاسم الظاهر أعلى رسالة البنك بالضبط، مش اسم حسابك.',
          ),
          helperMaxLines: 2,
        ),
        onChanged: (_) => setState(() {
          _messages = null;
          _error = null;
        }),
      ),
      if (_permissionDenied)
        SmsPermissionHelp(openSettings: widget.openSettings)
      else if (_error != null)
        CaptureNotice(_error!),
      TextButton(
        onPressed: _busy ? null : () => Navigator.pop(context),
        child: const NasehText('رجوع للإدخال اليدوي'),
      ),
      if (_messages != null && _messages!.isEmpty)
        const CaptureNotice('مفيش رسائل مطابقة للمرسل ده.'),
      if (_messages != null && _messages!.isNotEmpty) ...[
        const SectionHeader(title: 'اختار رسالة للمراجعة'),
        for (final message in _messages!)
          NasehCard(
            onTap: () => _open(message),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(message.sender, style: NasehType.bodyStrong),
                Text(
                  DateFormat(
                    'd MMMM y · HH:mm',
                    'ar_EG',
                  ).format(message.receivedAt.toLocal()),
                  style: NasehType.caption,
                ),
              ],
            ),
          ),
      ],
    ],
  );
}

class _BankMessageReview extends ConsumerStatefulWidget {
  const _BankMessageReview({required this.message});
  final BankSmsMessage message;

  @override
  ConsumerState<_BankMessageReview> createState() => _BankMessageReviewState();
}

class _BankMessageReviewState extends ConsumerState<_BankMessageReview> {
  bool _busy = false;
  String? _notice;

  Future<void> _edit([SmsPreviewCandidate? candidate]) async {
    final message = widget.message;
    final draft = await Navigator.of(context).push<CaptureDraft>(
      MaterialPageRoute(
        builder: (_) => CaptureEditor(
          source: CaptureSource.sms,
          rawText: message.body,
          smsSender: message.sender,
          smsReceivedAt: message.receivedAt,
          smsPreview: candidate,
        ),
      ),
    );
    if (!mounted || draft == null) return;
    await Navigator.of(context).push<CaptureDraft>(
      MaterialPageRoute(
        builder: (_) => CaptureEditor(source: CaptureSource.sms, draft: draft),
      ),
    );
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _preview() async {
    if (_busy) return;
    if (widget.message.body.trim().length > 4000) {
      setState(
        () => _notice = tr(
          'الرسالة أطول من حد المعاينة. أدخل البيانات يدويًا.',
          'This message is too long to preview. Enter the details manually.',
        ),
      );
      return;
    }
    final consent = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const SizedBox(
          width: double.infinity,
          child: NasehText(
            'إرسال الرسالة للمعاينة؟',
            textAlign: TextAlign.center,
          ),
        ),
        content: const NasehText(
          'هنرسل نص الرسالة دي واسم المرسل ووقت الاستلام للخادم لتحليلها. مفيش عملية هتتسجل دلوقتي.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('رجوع'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('أرسل للمعاينة'),
          ),
        ],
      ),
    );
    if (consent != true || !mounted) return;
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      final message = widget.message;
      final preview = await ref
          .read(captureRepositoryProvider)
          .previewSms(
            sender: message.sender,
            text: message.body,
            receivedAt: message.receivedAt,
          );
      if (!mounted) return;
      if (preview.candidate != null) {
        setState(() => _busy = false);
        await _edit(preview.candidate);
      } else {
        setState(
          () => _notice = preview.reason == SmsPreviewReason.ambiguous
              ? tr(
                  'الرسالة فيها بيانات محتملة لأكتر من عملية. أدخل البيانات يدويًا.',
                  'This message may contain details for more than one transaction. Enter the details manually.',
                )
              : tr(
                  'مقدرناش نحدد عملية من الرسالة. أدخل البيانات يدويًا.',
                  'We could not identify a transaction in this message. Enter the details manually.',
                ),
        );
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _notice = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'راجع رسالة البنك',
    footer: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        NasehButton(
          label: 'عاين الرسالة على الخادم',
          loading: _busy,
          onPressed: _preview,
        ),
        TextButton(
          onPressed: _busy ? null : () => _edit(),
          child: const NasehText('إدخال البيانات يدويًا'),
        ),
      ],
    ),
    children: [
      NasehCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Text(widget.message.sender, style: NasehType.bodyStrong),
            Text(
              DateFormat(
                'd MMMM y · HH:mm',
                'ar_EG',
              ).format(widget.message.receivedAt.toLocal()),
              style: NasehType.caption,
            ),
            SelectableText(widget.message.body),
          ],
        ),
      ),
      if (_notice != null) CaptureNotice(_notice!),
    ],
  );
}
