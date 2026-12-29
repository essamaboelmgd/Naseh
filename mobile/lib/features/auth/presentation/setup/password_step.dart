import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/localization/naseh_localizations.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/widgets/form_page.dart';
import '../../../../core/widgets/naseh_button.dart';
import '../../application/session_controller.dart';
import '../phone_password_form.dart';

/// Offered once, right after a code sign-up, while the sign-in is recent enough
/// for the server to accept a new password. Skipping keeps code-only sign-in.
class PasswordStep extends ConsumerStatefulWidget {
  const PasswordStep({super.key, required this.onDone});

  final VoidCallback onDone;

  @override
  ConsumerState<PasswordStep> createState() => _PasswordStepState();
}

class _PasswordStepState extends ConsumerState<PasswordStep> {
  final _password = TextEditingController();
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _password.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  void _skip() {
    ref.read(passwordOfferProvider.notifier).dismiss();
    widget.onDone();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).setPassword(_password.text);
      if (mounted) widget.onDone();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FormPage(
      showBack: false,
      title: 'اعمل كلمة سر',
      subtitle: 'تدخل بيها من أي مكان من غير ما تستنى كود.',
      action: NasehButton(
        label: 'احفظ كلمة السر',
        loading: _saving,
        onPressed: _password.text.length >= minPasswordLength ? _save : null,
      ),
      footer: TextButton(
        onPressed: _saving ? null : _skip,
        child: const NasehText('بعدين'),
      ),
      children: [
        const FieldLabel('كلمة السر'),
        TextField(
          key: const Key('new-password-field'),
          controller: _password,
          enabled: !_saving,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          maxLength: 128,
          textDirection: TextDirection.ltr,
          autofillHints: const [AutofillHints.newPassword],
          decoration: pageFieldDecoration(context).copyWith(
            counterText: '',
            helperText: nasehTranslate(context, '10 حروف أو أرقام على الأقل.'),
          ),
        ),
        ErrorText(_error),
      ],
    );
  }
}
