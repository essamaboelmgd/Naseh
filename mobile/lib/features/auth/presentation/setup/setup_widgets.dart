import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/naseh_app_bar.dart';
import '../../../../core/localization/app_language.dart';
import '../../../../core/localization/naseh_localizations.dart';

/// Four thin bars; [done] of them are green, counted from the reading start.
class SetupProgress extends StatelessWidget {
  const SetupProgress({super.key, required this.done});

  final int done;

  static const steps = 4;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('خطوة $done من $steps', 'Step $done of $steps'),
      child: Row(
        children: [
          for (var i = 0; i < steps; i++) ...[
            if (i > 0) const SizedBox(width: 6),
            Expanded(
              child: Container(
                height: 4,
                decoration: BoxDecoration(
                  color: i < done
                      ? NasehColors.brand500
                      : NasehPalette.of(context).line,
                  borderRadius: BorderRadius.circular(9),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// A setup step: back button, progress, heading, content, then the action.
class SetupStepPage extends StatelessWidget {
  const SetupStepPage({
    super.key,
    required this.step,
    required this.title,
    required this.subtitle,
    required this.content,
    required this.actions,
    required this.onBack,
    this.gap = 16,
    this.scrollContent = false,
  });

  final int step;
  final String title;
  final String subtitle;
  final Widget content;
  final List<Widget> actions;
  final VoidCallback onBack;
  final double gap;

  /// Lets a long [content] scroll between the heading and the action.
  final bool scrollContent;

  @override
  Widget build(BuildContext context) {
    final heading = [
      SetupProgress(done: step),
      SizedBox(height: gap),
      NasehText(title, style: NasehType.h1),
      SizedBox(height: gap),
      NasehText(
        subtitle,
        style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
      ),
      SizedBox(height: gap),
    ];
    return Scaffold(
      appBar: NasehAppBar(onBack: onBack),
      body: Padding(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ...heading,
            if (scrollContent)
              Expanded(child: content)
            else ...[
              content,
              const Spacer(),
            ],
            SizedBox(height: gap),
            ...actions,
          ],
        ),
      ),
    );
  }
}
