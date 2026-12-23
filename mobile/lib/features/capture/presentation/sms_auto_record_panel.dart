import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/capture/bank_sms_channel.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/application/finance_actions.dart';
import '../application/sms_auto_sync.dart';
import '../data/sms_sync_repository.dart';
import 'capture_views.dart';
import 'sms_permission_help.dart';

const smsAutoRecordLabel = 'سجّل العمليات من رسايل البنك تلقائيًا';
const smsAutoRecordExplanation =
    'لما تشغّلها، ناصح بيقرا على موبايلك رسايل البنوك اللي انت ضايفها هنا بس. '
    'بيبعت للخادم اسم المرسل ونص الرسالة ووقتها، والخادم بيطلع منها المبلغ ونوع العملية '
    'ويسجلها في الحساب اللي اخترته للبنك. الرسايل اللي مش واضحة بتستناك تراجعها.';
const smsAutoRecordStorage =
    'مش بنحتفظ بنص الرسالة: بنحتفظ بالعملية نفسها (المبلغ والوقت والمرسل والرصيد لو مكتوب) '
    'وبصمة للرسالة عشان متتسجلش مرتين. رسايلك التانية مش بتتقري.';
const smsAutoRecordStop =
    'توقفها في أي وقت من نفس المفتاح ده، وساعتها مفيش رسايل هتتبعت.';

/// Consent toggle, bank senders and their accounts for automatic recording.
class SmsAutoRecordPanel extends ConsumerStatefulWidget {
  const SmsAutoRecordPanel({
    super.key,
    this.openSettings,
    this.showSenders = true,
  });

  /// Replaces the native call that opens the app's system settings.
  final Future<bool> Function()? openSettings;
  final bool showSenders;

  @override
  ConsumerState<SmsAutoRecordPanel> createState() => _SmsAutoRecordPanelState();
}

class _SmsAutoRecordPanelState extends ConsumerState<SmsAutoRecordPanel> {
  final _sender = TextEditingController();
  bool _busy = false;
  bool _permissionDenied = false;
  String? _notice;

  @override
  void dispose() {
    _sender.dispose();
    super.dispose();
  }

  SmsSyncRepository get _repository => ref.read(smsSyncRepositoryProvider);
  BankSmsChannel get _channel => ref.read(bankSmsChannelProvider);

  Future<void> _guard(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      await action();
    } on ApiException catch (error) {
      if (mounted) setState(() => _notice = error.message);
    } on PlatformException {
      if (mounted) {
        setState(() => _notice = 'تعذر الوصول للرسايل على الجهاز. جرّب تاني.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<bool> _consent() async =>
      await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const SizedBox(
            width: double.infinity,
            child: NasehText(smsAutoRecordLabel, textAlign: TextAlign.center),
          ),
          content: const SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              spacing: 10,
              children: [
                NasehText(smsAutoRecordExplanation),
                NasehText(smsAutoRecordStorage),
                NasehText(smsAutoRecordStop),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const NasehText('رجوع'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(context, true),
              child: const NasehText('وافق وشغّل'),
            ),
          ],
        ),
      ) ??
      false;

  Future<void> _toggle(SmsSettings settings, bool enabled) async {
    if (_busy) return;
    if (enabled && (!await _consent() || !mounted)) return;
    final senders = [for (final s in settings.senders) s.sender];
    await _guard(() async {
      if (enabled && !await _channel.requestPermission()) {
        if (mounted) setState(() => _permissionDenied = true);
        return;
      }
      if (mounted) setState(() => _permissionDenied = false);
      await _repository.setAutoRecord(enabled: enabled);
      await _channel.configure(senders: senders, enabled: enabled);
      ref.invalidate(smsSettingsProvider);
    });
  }

  Future<void> _add() => _guard(() async {
    final sender = _sender.text.trim();
    if (sender.isEmpty) {
      setState(() => _notice = 'اكتب اسم مرسل البنك بالضبط.');
      return;
    }
    await _repository.addSender(sender);
    final settings = await _repository.settings();
    await _channel.configure(
      senders: [for (final row in settings.senders) row.sender],
      enabled: settings.autoRecord,
    );
    _sender.clear();
    ref.invalidate(smsSettingsProvider);
  });

  Future<void> _pickSender() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      if (!await _channel.requestPermission()) {
        if (mounted) setState(() => _permissionDenied = true);
        return;
      }
      final options = await _channel.discoverSenders();
      if (!mounted) return;
      if (options.isEmpty) {
        setState(
          () => _notice =
              'ملقيناش مرسلين بنوك في رسايل آخر 30 يوم. تقدر تكتب الاسم بإيدك.',
        );
        return;
      }
      final chosen = await showModalBottomSheet<String>(
        context: context,
        builder: (sheet) => SafeArea(
          child: ListView(
            shrinkWrap: true,
            children: [
              const ListTile(title: Text('اختار مرسل البنك')),
              for (final (sender, count) in options)
                ListTile(
                  title: Text(sender),
                  subtitle: Text(
                    Localizations.localeOf(context).languageCode == 'en'
                        ? '$count messages'
                        : '$count رسالة',
                  ),
                  onTap: () => Navigator.pop(sheet, sender),
                ),
            ],
          ),
        ),
      );
      if (chosen != null) _sender.text = chosen;
    } on PlatformException {
      if (mounted) {
        setState(() => _notice = 'تعذر قراءة مرسلين الرسايل. جرّب تاني.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _setAccount(BankSender sender, String? accountId) =>
      _guard(() async {
        await _repository.setSenderAccount(sender.id, accountId);
        ref.invalidate(smsSettingsProvider);
      });

  Future<void> _remove(BankSender sender) => _guard(() async {
    await _repository.removeSender(sender.id);
    final settings = await _repository.settings();
    await _channel.configure(
      senders: [for (final row in settings.senders) row.sender],
      enabled: settings.autoRecord,
    );
    ref.invalidate(smsSettingsProvider);
  });

  Future<void> _syncNow() => _guard(() async {
    final session = ref.read(sessionProvider).value;
    if (session is! SignedIn) return;
    final result = await ref.read(smsAutoSyncProvider).run(session.me.user.id);
    if (!mounted) return;
    if (result != null && result.recorded > 0) {
      ref.read(financeActionsProvider).refreshFinance();
    }
    final message = result == null
        ? 'مفيش رسايل اتقريت. اتأكد إن إذن الرسايل شغال وإنك ضايف بنك.'
        : smsSyncNotice(result) ?? 'مفيش رسايل جديدة من البنوك.';
    setState(() => _notice = message);
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(nasehTranslate(context, message))));
  });

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(smsSettingsProvider);
    return settings.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (_, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const CaptureNotice('تعذر تحميل إعدادات رسايل البنك.'),
          TextButton(
            onPressed: () => ref.invalidate(smsSettingsProvider),
            child: const NasehText('جرّب تاني'),
          ),
        ],
      ),
      data: (settings) => _content(context, settings),
    );
  }

  Widget _content(BuildContext context, SmsSettings settings) {
    final palette = NasehPalette.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        NasehCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 10,
            children: [
              Row(
                spacing: 12,
                children: [
                  LucideIcon(Lucide.sms, color: palette.brandInk),
                  Expanded(
                    child: NasehText(
                      smsAutoRecordLabel,
                      style: NasehType.bodyStrong.copyWith(color: palette.ink),
                    ),
                  ),
                  NasehToggle(
                    value: settings.autoRecord,
                    onChanged: (value) => _toggle(settings, value),
                  ),
                ],
              ),
              NasehText(
                smsAutoRecordExplanation,
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
              NasehText(
                smsAutoRecordStorage,
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
              NasehText(
                smsAutoRecordStop,
                style: NasehType.caption.copyWith(color: palette.muted),
              ),
            ],
          ),
        ),
        if (_permissionDenied)
          SmsPermissionHelp(openSettings: widget.openSettings),
        if (_notice != null) CaptureNotice(_notice!),
        if (widget.showSenders) ..._senders(settings),
      ],
    );
  }

  List<Widget> _senders(SmsSettings settings) {
    final accounts =
        ref
            .watch(accountsProvider)
            .value
            ?.accounts
            .where((account) => !account.archived)
            .toList() ??
        [];
    return [
      const SectionHeader(title: 'البنوك اللي بتتسجل'),
      if (settings.senders.isEmpty)
        const CaptureNotice(
          'ضيف اسم مرسل البنك زي ما بيظهر فوق رسالته، واختار الحساب اللي تتسجل فيه عملياته.',
        ),
      for (final sender in settings.senders)
        NasehCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 8,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(sender.sender, style: NasehType.bodyStrong),
                  ),
                  IconButton(
                    tooltip: nasehTranslate(context, 'شيل البنك'),
                    onPressed: _busy ? null : () => _remove(sender),
                    icon: const LucideIcon(Lucide.trash, size: 20),
                  ),
                ],
              ),
              NasehDropdown<String>(
                value: accounts.any((a) => a.id == sender.defaultAccountId)
                    ? sender.defaultAccountId
                    : null,
                hint: nasehTranslate(context, 'اختار الحساب اللي تتسجل فيه'),
                items: [
                  for (final account in accounts)
                    DropdownMenuItem(
                      value: account.id,
                      child: Text(account.name),
                    ),
                ],
                onChanged: _busy ? null : (id) => _setAccount(sender, id),
              ),
              if (sender.defaultAccountId == null)
                NasehText(
                  'من غير حساب، العمليات بتستناك تراجعها.',
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
            ],
          ),
        ),
      if (settings.canAddSender) ...[
        TextButton(
          onPressed: _busy ? null : _pickSender,
          child: const NasehText('اختار من رسايلك'),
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
        ),
        NasehButton(
          label: 'ضيف البنك',
          icon: Lucide.plus,
          variant: NasehButtonVariant.secondary,
          loading: _busy,
          onPressed: _add,
        ),
      ] else
        const CaptureNotice('تعذّر إضافة مرسل بنك تاني دلوقتي. جرّب بعد شوية.'),
      if (settings.autoRecord && settings.senders.isNotEmpty)
        TextButton(
          onPressed: _busy ? null : _syncNow,
          child: _busy
              ? const CircularProgressIndicator()
              : const NasehText('اقرا رسايل البنك دلوقتي'),
        ),
    ];
  }
}

/// Settings page for automatic recording; the manual scan stays a fallback.
class SmsAutoRecordScreen extends StatelessWidget {
  const SmsAutoRecordScreen({super.key, this.openSettings});

  final Future<bool> Function()? openSettings;

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'رسايل البنك',
    children: [SmsAutoRecordPanel(openSettings: openSettings)],
  );
}
