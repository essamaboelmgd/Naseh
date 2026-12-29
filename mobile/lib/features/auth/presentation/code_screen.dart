import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/code_input.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../application/session_controller.dart';
import '../data/auth_models.dart';
import 'credential_screen.dart';
import '../../../core/localization/app_language.dart';

class CodeScreen extends ConsumerStatefulWidget {
  const CodeScreen({super.key, required this.sent});

  final CodeSent sent;

  @override
  ConsumerState<CodeScreen> createState() => _CodeScreenState();
}

class _CodeScreenState extends ConsumerState<CodeScreen> {
  final _code = TextEditingController();
  Timer? _timer;
  late int _resendIn = widget.sent.resendInSeconds;
  bool _verifying = false;
  bool _resending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _code.addListener(() => setState(() {}));
    _startCountdown();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  void _startCountdown() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_resendIn <= 1) timer.cancel();
      setState(() => _resendIn = _resendIn > 0 ? _resendIn - 1 : 0);
    });
  }

  Future<void> _verify(String code) async {
    if (_verifying) return;
    setState(() {
      _verifying = true;
      _error = null;
    });
    try {
      await ref
          .read(sessionProvider.notifier)
          .verifyCode(widget.sent.phone, code);
    } on ApiException catch (error) {
      if (!mounted) return;
      if (error.code == 'TOTP_REQUIRED') {
        final factor = await showAuthenticatorCode(context);
        if (!mounted || factor == null) return;
        try {
          await ref
              .read(sessionProvider.notifier)
              .verifyCode(widget.sent.phone, code, totp: factor);
        } on ApiException catch (secondError) {
          if (mounted) setState(() => _error = secondError.message);
        }
      } else {
        _code.clear();
        setState(() => _error = error.message);
      }
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  Future<void> _resend() async {
    setState(() {
      _resending = true;
      _error = null;
    });
    try {
      final sent = await ref
          .read(sessionProvider.notifier)
          .requestCode(widget.sent.phone);
      setState(() => _resendIn = sent.resendInSeconds);
      _startCountdown();
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _resending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FormPage(
      title: 'اكتب الكود',
      subtitle: tr(
        'بعتنا كود من 6 أرقام على ${isolateLtr(formatPhone(widget.sent.phone))}',
        'We sent a 6-digit code to ${isolateLtr(formatPhone(widget.sent.phone))}',
      ),
      action: NasehButton(
        label: 'ادخل',
        loading: _verifying,
        onPressed: _code.text.length == 6 ? () => _verify(_code.text) : null,
      ),
      children: [
        CodeInput(
          controller: _code,
          hasError: _error != null,
          enabled: !_verifying,
          onCompleted: _verify,
        ),
        ErrorText(_error),
        const SizedBox(height: 20),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            TextButton(
              onPressed: () => context.pop(),
              child: const NasehText('غيّر الرقم'),
            ),
            if (_resendIn > 0)
              Text(
                tr(
                  'تقدر تطلب كود تاني بعد $_resendIn ثانية',
                  'You can ask for another code in $_resendIn s',
                ),
                style: NasehTextStyles.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              )
            else
              TextButton(
                onPressed: _resending ? null : _resend,
                child: const NasehText('ابعت كود تاني'),
              ),
          ],
        ),
      ],
    );
  }
}
