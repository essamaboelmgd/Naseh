import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/validation/email.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../waitlist/application/launch_provider.dart';
import '../application/session_controller.dart';
import 'credential_screen.dart';
import 'phone_sign_in.dart';
import '../../../core/localization/app_language.dart';

const minPasswordLength = 10;
const _minIdentifierLength = 6;
const _maxEmailLength = 254;

/// Sign-in while SMS codes are off: the number or email with a password. A new
/// account needs all three. In waitlist mode it only signs in, and people
/// without an account are offered the waitlist.
class PhonePasswordForm extends ConsumerStatefulWidget {
  const PhonePasswordForm({super.key, this.enabled = true, this.onBusy});

  final bool enabled;
  final ValueChanged<bool>? onBusy;

  @override
  ConsumerState<PhonePasswordForm> createState() => _PhonePasswordFormState();
}

class _PhonePasswordFormState extends ConsumerState<PhonePasswordForm> {
  final _identifier = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _creating = false;
  bool _busy = false;
  String? _error;

  List<TextEditingController> get _fields => [
    _identifier,
    _phone,
    _email,
    _password,
  ];

  @override
  void initState() {
    super.initState();
    for (final field in _fields) {
      field.addListener(_refresh);
    }
  }

  @override
  void dispose() {
    for (final field in _fields) {
      field.dispose();
    }
    super.dispose();
  }

  void _refresh() => setState(() {});

  bool get _ready => _creating
      ? isValidPhoneInput(_phone.text) &&
            isValidEmailInput(_email.text) &&
            _password.text.length >= minPasswordLength
      : _identifier.text.trim().length >= _minIdentifierLength &&
            _password.text.isNotEmpty;

  /// The number for the waitlist form, when that is what was typed here.
  String get _typedPhone =>
      isValidPhoneInput(_identifier.text) ? _identifier.text.trim() : '';

  void _setBusy(bool busy) {
    if (mounted) setState(() => _busy = busy);
    widget.onBusy?.call(busy);
  }

  Future<void> _submit() async {
    if (_busy || !_ready) return;
    _setBusy(true);
    setState(() => _error = null);
    final session = ref.read(sessionProvider.notifier);
    final identifier = _identifier.text.trim();
    final password = _password.text;
    try {
      if (_creating) {
        await session.registerWithPassword(
          phone: _phone.text.trim(),
          email: _email.text.trim(),
          password: password,
        );
        return;
      }
      try {
        await session.passwordLogin(identifier, password);
      } on ApiException catch (error) {
        if (error.code != 'TOTP_REQUIRED' || !mounted) rethrow;
        final factor = await showAuthenticatorCode(context);
        if (factor != null && mounted) {
          await session.passwordLogin(identifier, password, totp: factor);
        }
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = _messageFor(error));
    } finally {
      _setBusy(false);
    }
  }

  String _messageFor(ApiException error) =>
      error.code == 'VALIDATION_FAILED' && error.details['field'] == 'phone'
      ? tr(
          'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678',
          'Enter a valid Egyptian mobile number, like 010 1234 5678',
        )
      : error.message;

  void _mode(bool creating) => setState(() {
    _creating = creating;
    _error = null;
  });

  @override
  Widget build(BuildContext context) {
    final enabled = widget.enabled && !_busy;
    final waitlist = ref.watch(waitlistModeProvider).value ?? false;
    final creating = _creating && !waitlist;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!waitlist) ...[
          SegmentedButton<bool>(
            showSelectedIcon: false,
            segments: const [
              ButtonSegment(value: false, label: NasehText('عندي حساب')),
              ButtonSegment(value: true, label: NasehText('حساب جديد')),
            ],
            selected: {_creating},
            onSelectionChanged: enabled ? (value) => _mode(value.first) : null,
          ),
          const SizedBox(height: 20),
        ],
        if (creating) ...[
          const FieldLabel('رقم الموبايل'),
          PhoneNumberField(
            controller: _phone,
            enabled: enabled,
            onSubmitted: () {},
          ),
          const SizedBox(height: 16),
          const FieldLabel('الإيميل'),
          TextField(
            key: const Key('email-field'),
            controller: _email,
            enabled: enabled,
            keyboardType: TextInputType.emailAddress,
            textDirection: TextDirection.ltr,
            autocorrect: false,
            textInputAction: TextInputAction.next,
            maxLength: _maxEmailLength,
            autofillHints: const [AutofillHints.email],
            decoration: pageFieldDecoration(context).copyWith(counterText: ''),
          ),
        ] else ...[
          const FieldLabel('رقم الموبايل أو الإيميل'),
          TextField(
            key: const Key('identifier-field'),
            controller: _identifier,
            enabled: enabled,
            keyboardType: TextInputType.emailAddress,
            textDirection: TextDirection.ltr,
            autocorrect: false,
            textInputAction: TextInputAction.next,
            maxLength: _maxEmailLength,
            autofillHints: const [AutofillHints.username],
            decoration: pageFieldDecoration(context).copyWith(counterText: ''),
          ),
        ],
        const SizedBox(height: 16),
        const FieldLabel('كلمة السر'),
        TextField(
          key: const Key('password-field'),
          controller: _password,
          enabled: enabled,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          maxLength: 128,
          textDirection: TextDirection.ltr,
          textInputAction: TextInputAction.done,
          autofillHints: [
            creating ? AutofillHints.newPassword : AutofillHints.password,
          ],
          onSubmitted: (_) => _submit(),
          decoration: pageFieldDecoration(context).copyWith(
            counterText: '',
            helperText: creating
                ? nasehTranslate(context, '10 حروف أو أرقام على الأقل.')
                : null,
          ),
        ),
        ErrorText(_error),
        const SizedBox(height: 16),
        NasehButton(
          label: creating
              ? tr('اعمل الحساب', 'Create account')
              : tr('ادخل', 'Sign in'),
          variant: NasehButtonVariant.brand,
          loading: _busy,
          onPressed: _ready && widget.enabled ? _submit : null,
        ),
        if (waitlist) ...[
          const SizedBox(height: 16),
          const NasehText(
            'لو معندكش حساب، انضم لقايمة الانتظار.',
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 12),
          NasehButton(
            label: 'انضم لقايمة الانتظار',
            variant: NasehButtonVariant.soft,
            onPressed: enabled
                ? () => context.push('/waitlist', extra: _typedPhone)
                : null,
          ),
        ],
      ],
    );
  }
}
