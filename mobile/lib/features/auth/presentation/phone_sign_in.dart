import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/theme/tokens.g.dart';
import '../data/auth_models.dart';

const _phoneDigits = 11;
final _egyptianMobile = RegExp(r'^0?1[0125]\d{8}$');

/// An Egyptian mobile number, with or without the leading 0.
bool isValidPhoneInput(String text) => _egyptianMobile.hasMatch(text.trim());

/// Requests a sign-in code for the typed number. Shared by the phone page and
/// the login screen so both validate and fail the same way.
class PhoneSignInController extends ChangeNotifier {
  PhoneSignInController({
    required this.request,
    required this.onSent,
    this.onWaitlistOnly,
  }) {
    text.addListener(notifyListeners);
  }

  final Future<CodeSent> Function(String phone) request;
  final Future<void> Function(CodeSent sent) onSent;

  /// Called with the typed number when the server is in waitlist mode and the
  /// number has no account; the caller offers the waitlist instead of an error.
  final Future<void> Function(String phone)? onWaitlistOnly;
  final text = TextEditingController();
  bool _sending = false;
  String? _error;
  bool _disposed = false;

  bool get sending => _sending;
  String? get error => _error;
  bool get ready => isValidPhoneInput(text.text);

  Future<void> submit() async {
    if (_sending || !ready) return;
    _sending = true;
    _error = null;
    notifyListeners();
    try {
      await onSent(await request(text.text.trim()));
    } on ApiException catch (error) {
      if (error.code == 'WAITLIST_ONLY' && onWaitlistOnly != null) {
        await onWaitlistOnly!(text.text.trim());
        return;
      }
      _error = error.code == 'VALIDATION_FAILED'
          ? 'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678'
          : error.message;
    } finally {
      _sending = false;
      if (!_disposed) notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    text.dispose();
    super.dispose();
  }
}

/// The mobile number box: a fixed +20 prefix and western digits, left to right.
/// [PhoneSignInController.text] feeds it on the code page; any controller works.
class PhoneNumberField extends StatelessWidget {
  const PhoneNumberField({
    super.key,
    required this.controller,
    required this.onSubmitted,
    this.autofocus = false,
    this.enabled = true,
  });

  final TextEditingController controller;
  final VoidCallback onSubmitted;
  final bool autofocus;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Directionality(
      textDirection: TextDirection.ltr,
      child: TextField(
        key: const Key('phone-field'),
        controller: controller,
        autofocus: autofocus,
        enabled: enabled,
        keyboardType: TextInputType.phone,
        autofillHints: const [AutofillHints.telephoneNumberNational],
        textInputAction: TextInputAction.done,
        onSubmitted: (_) => onSubmitted(),
        inputFormatters: [
          FilteringTextInputFormatter.digitsOnly,
          LengthLimitingTextInputFormatter(_phoneDigits),
        ],
        style: NasehTextStyles.h3.copyWith(letterSpacing: 1),
        decoration: InputDecoration(
          hintText: '010 1234 5678',
          filled: true,
          fillColor: palette.surface,
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: BorderSide(color: palette.line),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(
              color: NasehColors.brand500,
              width: 1.5,
            ),
          ),
          prefixIcon: Container(
            margin: const EdgeInsets.all(8),
            padding: const EdgeInsets.symmetric(horizontal: 10),
            alignment: Alignment.center,
            width: 52,
            decoration: BoxDecoration(
              color: palette.soft,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              '+20',
              style: NasehTextStyles.bodyStrong.copyWith(color: palette.ink),
            ),
          ),
        ),
      ),
    );
  }
}
