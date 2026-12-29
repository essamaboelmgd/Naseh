import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
import '../theme/naseh_palette.dart';
import 'form_page.dart';

const _maxPasswordLength = 128;

/// A password box that can show what was typed.
class PasswordField extends StatefulWidget {
  const PasswordField({
    super.key,
    required this.controller,
    this.enabled = true,
    this.label,
    this.helper,
    this.autofillHint = AutofillHints.password,
    this.onChanged,
    this.onSubmitted,
  });

  final TextEditingController controller;
  final bool enabled;
  final String? label;
  final String? helper;
  final String autofillHint;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _visible = false;

  String? _translated(String? text) =>
      text == null ? null : nasehTranslate(context, text);

  @override
  Widget build(BuildContext context) => TextField(
    controller: widget.controller,
    enabled: widget.enabled,
    obscureText: !_visible,
    autocorrect: false,
    enableSuggestions: false,
    maxLength: _maxPasswordLength,
    textDirection: TextDirection.ltr,
    textInputAction: TextInputAction.done,
    autofillHints: [widget.autofillHint],
    onChanged: widget.onChanged,
    onSubmitted: widget.onSubmitted,
    decoration: pageFieldDecoration(context).copyWith(
      counterText: '',
      labelText: _translated(widget.label),
      helperText: _translated(widget.helper),
      suffixIcon: IconButton(
        tooltip: _translated(
          _visible ? 'اخفي كلمة المرور' : 'اظهر كلمة المرور',
        ),
        onPressed: () => setState(() => _visible = !_visible),
        icon: LucideIcon(
          _visible ? Lucide.eyeOff : Lucide.eye,
          size: 20,
          color: NasehPalette.of(context).muted,
        ),
      ),
    ),
  );
}
