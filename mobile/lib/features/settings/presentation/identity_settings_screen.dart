import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/format/format.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../auth/application/google_proof.dart';
import '../../auth/application/session_controller.dart';
import '../../auth/application/sign_in_methods.dart';
import '../../auth/data/auth_models.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/format/digit_formatters.dart';

String _linkError(ApiException error) => switch (error.code) {
  'UNAUTHENTICATED' => tr(
    'سجّل الدخول تاني قبل تغيير إعدادات الأمان.',
    'Sign in again before changing security settings.',
  ),
  'CONFLICT' => tr(
    'طريقة الدخول دي مرتبطة بحساب تاني.',
    'This sign-in method belongs to another account.',
  ),
  _ => error.message,
};

class IdentitySettingsScreen extends ConsumerStatefulWidget {
  const IdentitySettingsScreen({super.key});

  @override
  ConsumerState<IdentitySettingsScreen> createState() =>
      _IdentitySettingsScreenState();
}

class _IdentitySettingsScreenState
    extends ConsumerState<IdentitySettingsScreen> {
  bool _busy = false;
  String? _message;

  Future<void> _linkGoogle() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    final owner = ref.read(meProvider).user.id;
    try {
      final token = await acquireGoogleProof(ref, isActive: () => mounted);
      if (token == null || !mounted) return;
      final active = ref.read(sessionProvider).value;
      if (active is! SignedIn || active.me.user.id != owner) return;
      await ref.read(sessionProvider.notifier).linkGoogle(token);
      if (mounted) {
        setState(
          () => _message = tr('تم ربط حساب Google.', 'Google account linked.'),
        );
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _message = _linkError(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _openContact(bool email) async {
    final linked = await context.push<bool>(
      email ? '/settings/identities/email' : '/settings/identities/phone',
    );
    if (linked == true && mounted) {
      setState(
        () => _message = tr('تم ربط طريقة الدخول.', 'Sign-in method linked.'),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(meProvider).user;
    final methods =
        ref.watch(signInMethodsProvider).value ?? SignInMethods.unknown;
    return Scaffold(
      appBar: const NasehAppBar(title: 'طرق الدخول المرتبطة'),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const NasehText(
            'اربط طريقة دخول بديلة بحسابك الحالي بعد إثبات ملكيتها. لازم تكون سجلت الدخول مؤخرًا.',
          ),
          const SizedBox(height: 20),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: const NasehText('البريد الإلكتروني'),
            subtitle: user.email == null
                ? const NasehText('غير مربوط')
                : Text(user.email!, textDirection: TextDirection.ltr),
          ),
          if (methods.email)
            NasehButton(
              label: user.email == null
                  ? tr('اربط بريد إلكتروني', 'Link email address')
                  : tr('غيّر البريد الإلكتروني', 'Change email address'),
              variant: NasehButtonVariant.secondary,
              onPressed: _busy ? null : () => _openContact(true),
            ),
          const SizedBox(height: 16),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: const NasehText('رقم الموبايل'),
            subtitle: user.phone == null
                ? const NasehText('غير مربوط')
                : Text(
                    formatPhone(user.phone!),
                    textDirection: TextDirection.ltr,
                  ),
          ),
          if (!methods.phonePasswordOnly)
            NasehButton(
              label: user.phone == null
                  ? tr('اربط رقم موبايل', 'Link phone number')
                  : tr('غيّر رقم الموبايل', 'Change phone number'),
              variant: NasehButtonVariant.secondary,
              onPressed: _busy ? null : () => _openContact(false),
            ),
          if (methods.google) ...[
            const SizedBox(height: 20),
            NasehButton(
              label: 'اربط حساب Google',
              loading: _busy,
              onPressed: _linkGoogle,
            ),
          ],
          if (_message != null) ...[
            const SizedBox(height: 12),
            Semantics(liveRegion: true, child: NasehText(_message!)),
          ],
        ],
      ),
    );
  }
}

class LinkContactScreen extends ConsumerStatefulWidget {
  const LinkContactScreen({super.key, required this.email});
  final bool email;

  @override
  ConsumerState<LinkContactScreen> createState() => _LinkContactScreenState();
}

class _LinkContactScreenState extends ConsumerState<LinkContactScreen> {
  final _contact = TextEditingController();
  final _code = TextEditingController();
  String? _requested;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _contact.dispose();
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
    try {
      final requested = _requested;
      if (requested == null) {
        final contact = _contact.text.trim();
        var target = contact;
        if (widget.email) {
          await session.requestEmail(contact);
        } else {
          target = (await session.requestCode(contact)).phone;
        }
        if (mounted) setState(() => _requested = target);
        return;
      }
      if (widget.email) {
        await session.linkEmail(requested, _code.text.trim());
      } else {
        await session.linkPhone(requested, _code.text.trim());
      }
      if (mounted) context.pop(true);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = _linkError(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final requested = _requested;
    final contact = _contact.text.trim();
    final ready = requested == null
        ? widget.email
              ? contact.contains('@') && contact.length <= 254
              : contact.length >= 10 && contact.length <= 20
        : RegExp(r'^[0-9]{6}$').hasMatch(_code.text.trim());
    return FormPage(
      title: widget.email
          ? tr('اربط بريد إلكتروني', 'Link email address')
          : tr('اربط رقم موبايل', 'Link phone number'),
      subtitle:
          'هنبعتلك كود لإثبات ملكيتك قبل ربط طريقة الدخول بالحساب الحالي.',
      action: NasehButton(
        label: requested == null
            ? tr('ابعت الكود', 'Send code')
            : tr('تأكيد الربط', 'Confirm link'),
        loading: _busy,
        onPressed: ready ? _submit : null,
      ),
      children: [
        TextField(
          controller: _contact,
          enabled: !_busy && requested == null,
          autocorrect: false,
          keyboardType: widget.email
              ? TextInputType.emailAddress
              : TextInputType.phone,
          textDirection: TextDirection.ltr,
          onChanged: (_) => setState(() {}),
          decoration: pageFieldDecoration(context).copyWith(
            labelText: nasehTranslate(
              context,
              widget.email
                  ? tr('البريد الإلكتروني', 'Email')
                  : tr('رقم الموبايل', 'Mobile number'),
            ),
          ),
        ),
        if (requested != null) ...[
          const SizedBox(height: 12),
          Text(requested, textDirection: TextDirection.ltr),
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
                    _requested = null;
                    _code.clear();
                  }),
            child: const NasehText('غيّر البيانات أو اطلب كود تاني'),
          ),
        ],
        ErrorText(_error),
      ],
    );
  }
}
