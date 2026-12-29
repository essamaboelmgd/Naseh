import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../theme/tokens.g.dart';
import '../theme/naseh_palette.dart';
import '../localization/naseh_localizations.dart';
import 'naseh_app_bar.dart';

/// Layout for the sign-in and setup steps: heading, scrolling body,
/// and the main action pinned above the keyboard.
class FormPage extends StatelessWidget {
  const FormPage({
    super.key,
    required this.title,
    required this.subtitle,
    required this.children,
    required this.action,
    this.eyebrow,
    this.footer,
    this.showBack = true,
  });

  final String title;
  final String subtitle;
  final String? eyebrow;
  final List<Widget> children;
  final Widget action;
  final Widget? footer;
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: NasehAppBar(showBack: showBack ? null : false),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                children: [
                  if (eyebrow != null) ...[
                    NasehText(
                      eyebrow!,
                      style: NasehTextStyles.captionMedium.copyWith(
                        color: context.tone(NasehColors.brand600),
                      ),
                    ),
                    const SizedBox(height: 6),
                  ],
                  NasehText(title, style: NasehTextStyles.h1),
                  const SizedBox(height: 8),
                  NasehText(
                    subtitle,
                    style: NasehTextStyles.body.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                  const SizedBox(height: 28),
                  ...children,
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  action,
                  if (footer != null) ...[const SizedBox(height: 12), footer!],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class FieldLabel extends StatelessWidget {
  const FieldLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: NasehText(text, style: NasehTextStyles.bodyStrong),
  );
}

/// White, outlined boxes for fields that sit straight on the page background,
/// where the theme's soft fill would not be visible.
InputDecoration pageFieldDecoration(BuildContext context) {
  final palette = NasehPalette.of(context);
  return InputDecoration(
    filled: true,
    fillColor: palette.surface,
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: BorderSide(color: palette.line),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: const BorderSide(color: NasehColors.brand500, width: 1.5),
    ),
  );
}

class ErrorText extends StatelessWidget {
  const ErrorText(this.message, {super.key});

  final String? message;

  @override
  Widget build(BuildContext context) {
    if (message == null) return const SizedBox.shrink();
    return Semantics(
      liveRegion: true,
      child: Container(
        margin: const EdgeInsets.only(top: 12),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: context.tone(NasehColors.danger50),
          borderRadius: BorderRadius.circular(NasehRadius.sm),
        ),
        child: Row(
          children: [
            LucideIcon(
              Lucide.alert,
              size: 18,
              color: context.tone(NasehColors.danger500),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message!,
                style: NasehTextStyles.caption.copyWith(
                  color: context.tone(NasehColors.danger500),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
