import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../localization/naseh_localizations.dart';
import '../theme/tokens.g.dart';
import '../theme/naseh_palette.dart';

/// Six digit boxes backed by one hidden field, so paste and SMS autofill just work.
class CodeInput extends StatefulWidget {
  const CodeInput({
    super.key,
    required this.onCompleted,
    this.length = 6,
    this.hasError = false,
    this.enabled = true,
    this.controller,
  });

  final ValueChanged<String> onCompleted;
  final int length;
  final bool hasError;
  final bool enabled;
  final TextEditingController? controller;

  @override
  State<CodeInput> createState() => _CodeInputState();
}

class _CodeInputState extends State<CodeInput> {
  late final TextEditingController _controller =
      widget.controller ?? TextEditingController();
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _controller.addListener(_changed);
  }

  @override
  void didUpdateWidget(CodeInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.enabled && !oldWidget.enabled && widget.hasError) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _focus.requestFocus();
      });
    }
  }

  @override
  void dispose() {
    _controller.removeListener(_changed);
    if (widget.controller == null) _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _changed() {
    setState(() {});
    if (_controller.text.length == widget.length) {
      widget.onCompleted(_controller.text);
    }
  }

  @override
  Widget build(BuildContext context) {
    final value = _controller.text;
    return Semantics(
      label: nasehTranslate(context, 'كود الدخول'),
      textField: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _focus.requestFocus,
        child: Stack(
          children: [
            Directionality(
              textDirection: TextDirection.ltr,
              child: Row(
                children: [
                  for (var i = 0; i < widget.length; i++) ...[
                    if (i > 0) const SizedBox(width: 8),
                    Expanded(child: _box(i, value)),
                  ],
                ],
              ),
            ),
            Positioned.fill(
              child: Opacity(
                opacity: 0,
                child: TextField(
                  key: const Key('code-input'),
                  controller: _controller,
                  focusNode: _focus,
                  enabled: widget.enabled,
                  autofocus: true,
                  showCursor: false,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(widget.length),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _box(int index, String value) {
    final filled = index < value.length;
    final active = index == value.length && _focus.hasFocus;
    final borderColor = widget.hasError
        ? context.tone(NasehColors.danger500)
        : active
        ? NasehColors.brand500
        : NasehPalette.of(context).line;

    return AnimatedContainer(
      duration: const Duration(milliseconds: 120),
      height: 60,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
        border: Border.all(
          color: borderColor,
          width: active || widget.hasError ? 1.5 : 1,
        ),
      ),
      child: Text(filled ? value[index] : '', style: NasehTextStyles.numberM),
    );
  }
}
