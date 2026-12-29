import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/password_field.dart';
import '../application/session_controller.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/format/digit_formatters.dart';

bool _validFactor(String text) =>
    RegExp(r'^(?:[0-9]{6}|[a-fA-F0-9]{16})$').hasMatch(text);

Future<String?> showAuthenticatorCode(BuildContext context) =>
    showDialog<String>(
      context: context,
      builder: (context) => const _AuthenticatorDialog(),
    );

class _AuthenticatorDialog extends StatefulWidget {
  const _AuthenticatorDialog();

  @override
  State<_AuthenticatorDialog> createState() => _AuthenticatorDialogState();
}

class _AuthenticatorDialogState extends State<_AuthenticatorDialog> {
  String _code = '';

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const NasehText('رمز المصادقة'),
    content: TextField(
      autofocus: true,
      obscureText: true,
      autocorrect: false,
      enableSuggestions: false,
      textDirection: TextDirection.ltr,
      onChanged: (value) => setState(() => _code = value.trim()),
      decoration: InputDecoration(
        labelText: nasehTranslate(context, 'رمز التطبيق أو الاسترداد'),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const NasehText('إلغاء'),
      ),
      TextButton(
        onPressed: _validFactor(_code)
            ? () => Navigator.pop(context, _code)
            : null,
        child: const NasehText('تأكيد'),
      ),
    ],
  );
}

class CredentialScreen extends ConsumerStatefulWidget {
  const CredentialScreen({super.key, required this.email});

  final bool email;

  @override
  ConsumerState<CredentialScreen> createState() => _CredentialScreenState();
}

class _CredentialScreenState extends ConsumerState<CredentialScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  bool _requested = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final session = ref.read(sessionProvider.notifier);
    final identifier = _identifier.text.trim();
    final password = _password.text;
    final code = _code.text.trim();
    Future<void> signIn([String? factor]) => widget.email
        ? session.verifyEmail(identifier, code, totp: factor)
        : session.passwordLogin(identifier, password, totp: factor);
    try {
      if (widget.email && !_requested) {
        await session.requestEmail(identifier);
        if (mounted) setState(() => _requested = true);
        return;
      }
      try {
        await signIn();
      } on ApiException catch (error) {
        if (error.code != 'TOTP_REQUIRED') rethrow;
        if (!mounted) return;
        final factor = await showAuthenticatorCode(context);
        if (factor != null && mounted) await signIn(factor);
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final valid =
        _identifier.text.trim().isNotEmpty &&
        (widget.email
            ? (!_requested || RegExp(r'^[0-9]{6}$').hasMatch(_code.text))
            : _password.text.isNotEmpty);
    return FormPage(
      title: widget.email
          ? tr('ادخل بالإيميل', 'Sign in with email')
          : tr('ادخل بكلمة مرور', 'Sign in with password'),
      subtitle: widget.email
          ? tr(
              'هنبعتلك رمز دخول على بريدك الإلكتروني.',
              'We will send a sign-in code to your email.',
            )
          : tr(
              'اكتب رقم الموبايل أو البريد وكلمة المرور.',
              'Enter your phone or email and password.',
            ),
      action: NasehButton(
        label: widget.email && !_requested
            ? tr('ابعت الكود', 'Send code')
            : tr('ادخل', 'Sign in'),
        loading: _busy,
        onPressed: valid ? _submit : null,
      ),
      children: [
        TextField(
          controller: _identifier,
          enabled: !_busy && !_requested,
          autocorrect: false,
          keyboardType: TextInputType.emailAddress,
          textDirection: TextDirection.ltr,
          onChanged: (_) => setState(() {}),
          decoration: pageFieldDecoration(context).copyWith(
            labelText: nasehTranslate(
              context,
              widget.email
                  ? tr('البريد الإلكتروني', 'Email')
                  : tr('البريد أو رقم الموبايل', 'Email or phone number'),
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (widget.email && _requested) ...[
          TextField(
            controller: _code,
            enabled: !_busy,
            keyboardType: TextInputType.number,
            textDirection: TextDirection.ltr,
            maxLength: 6,
            inputFormatters: digitFormatters(6),
            onChanged: (_) => setState(() {}),
            decoration: pageFieldDecoration(
              context,
            ).copyWith(labelText: nasehTranslate(context, 'اكتب الكود')),
          ),
          TextButton(
            onPressed: _busy
                ? null
                : () => setState(() {
                    _requested = false;
                    _code.clear();
                  }),
            child: const NasehText('غيّر البريد'),
          ),
        ] else if (!widget.email)
          PasswordField(
            controller: _password,
            enabled: !_busy,
            label: 'كلمة المرور',
            onChanged: (_) => setState(() {}),
            onSubmitted: (_) {
              if (valid) _submit();
            },
          ),
        ErrorText(_error),
      ],
    );
  }
}
