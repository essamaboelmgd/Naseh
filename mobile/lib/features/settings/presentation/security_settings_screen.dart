import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../auth/application/session_controller.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/data/auth_repository.dart';
import '../../auth/presentation/credential_screen.dart';
import '../../../core/localization/app_language.dart';

class SecuritySettingsScreen extends ConsumerStatefulWidget {
  const SecuritySettingsScreen({super.key});

  @override
  ConsumerState<SecuritySettingsScreen> createState() =>
      _SecuritySettingsScreenState();
}

class _SecuritySettingsScreenState
    extends ConsumerState<SecuritySettingsScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _message;

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function(AuthRepository auth) action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await action(ref.read(authRepositoryProvider));
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _message =
              error.code == 'UNAUTHENTICATED' ||
                  error.details['reason'] == 'RECENT_SIGN_IN_REQUIRED'
              ? tr(
                  'سجّل الدخول تاني قبل تغيير إعدادات الأمان.',
                  'Sign in again before changing security settings.',
                )
              : error.message,
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _setPassword() => _run((auth) async {
    await auth.setPassword(_password.text);
    if (!mounted) return;
    _password.clear();
    _confirm.clear();
    setState(() => _message = tr('تم حفظ كلمة المرور.', 'Password saved.'));
  });

  /// The change is already saved, so a failed refresh is not worth an error.
  Future<void> _refreshAccount() async {
    try {
      await ref.read(sessionProvider.notifier).reload();
    } on ApiException {
      return;
    }
  }

  Future<void> _enable() => _run((auth) async {
    final secret = await auth.setupTotp();
    if (!mounted) return;
    final code = await showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (context) => _SetupDialog(secret: secret),
    );
    if (!mounted || code == null) return;
    final recovery = await auth.enableTotp(code);
    if (!mounted) return;
    unawaited(_refreshAccount());
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        title: const NasehText('رموز الاسترداد'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const NasehText(
                'احفظ الرموز دي في مكان آمن. كل رمز للاستخدام مرة واحدة.',
              ),
              const SizedBox(height: 12),
              SelectableText(
                recovery.join('\n'),
                textDirection: TextDirection.ltr,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const NasehText('تم'),
          ),
        ],
      ),
    );
    if (mounted) {
      setState(
        () => _message = tr(
          'تم تفعيل المصادقة الثنائية.',
          'Two-factor authentication enabled.',
        ),
      );
    }
  });

  Future<void> _disable() => _run((auth) async {
    final code = await showAuthenticatorCode(context);
    if (code == null || !mounted) return;
    await auth.disableTotp(code);
    await _refreshAccount();
    if (mounted) {
      setState(
        () => _message = tr(
          'تم إيقاف المصادقة الثنائية.',
          'Two-factor authentication disabled.',
        ),
      );
    }
  });

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const NasehAppBar(title: 'أمان الحساب'),
    body: ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const NasehText('تغيير إعدادات الأمان يحتاج تسجيل دخول حديث.'),
        const SizedBox(height: 16),
        NasehButton(
          label: 'طرق الدخول المرتبطة',
          variant: NasehButtonVariant.secondary,
          onPressed: _busy ? null : () => context.push('/settings/identities'),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _password,
          enabled: !_busy,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          maxLength: 128,
          onChanged: (_) => setState(() {}),
          decoration: pageFieldDecoration(
            context,
          ).copyWith(labelText: nasehTranslate(context, 'كلمة مرور جديدة')),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _confirm,
          enabled: !_busy,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          onChanged: (_) => setState(() {}),
          decoration: pageFieldDecoration(
            context,
          ).copyWith(labelText: nasehTranslate(context, 'أكد كلمة المرور')),
        ),
        const SizedBox(height: 12),
        NasehButton(
          label: 'حفظ كلمة المرور',
          onPressed:
              !_busy &&
                  _password.text.length >= 10 &&
                  _password.text == _confirm.text
              ? _setPassword
              : null,
        ),
        const SizedBox(height: 24),
        if (ref.watch(meProvider).user.twoFactor)
          NasehButton(
            label: 'إيقاف المصادقة الثنائية',
            variant: NasehButtonVariant.secondary,
            onPressed: _busy ? null : _disable,
          )
        else
          NasehButton(
            label: 'تفعيل المصادقة الثنائية',
            onPressed: _busy ? null : _enable,
          ),
        if (_busy) const LinearProgressIndicator(),
        if (_message != null) ...[
          const SizedBox(height: 16),
          Semantics(liveRegion: true, child: NasehText(_message!)),
        ],
      ],
    ),
  );
}

class _SetupDialog extends StatefulWidget {
  const _SetupDialog({required this.secret});
  final String secret;

  @override
  State<_SetupDialog> createState() => _SetupDialogState();
}

class _SetupDialogState extends State<_SetupDialog> {
  String _code = '';

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const NasehText('تفعيل المصادقة الثنائية'),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const NasehText(
            'ضيف المفتاح ده في تطبيق المصادقة واكتب رمز الـ6 أرقام.',
          ),
          const SizedBox(height: 12),
          SelectableText(widget.secret, textDirection: TextDirection.ltr),
          const SizedBox(height: 12),
          TextField(
            keyboardType: TextInputType.number,
            maxLength: 6,
            onChanged: (value) => setState(() => _code = value),
            decoration: InputDecoration(
              labelText: nasehTranslate(context, 'رمز المصادقة'),
            ),
          ),
        ],
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const NasehText('إلغاء'),
      ),
      TextButton(
        onPressed: RegExp(r'^[0-9]{6}$').hasMatch(_code)
            ? () => Navigator.pop(context, _code)
            : null,
        child: const NasehText('تأكيد'),
      ),
    ],
  );
}
