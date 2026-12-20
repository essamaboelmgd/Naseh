import 'package:material_ui/material_ui.dart';
import '../localization/naseh_localizations.dart';

import '../icons/lucide_icon.dart';
import '../theme/app_theme.dart';
import 'naseh_icon_button.dart';

/// Back button, centred title and one optional action, as in the design.
class NasehAppBar extends StatelessWidget implements PreferredSizeWidget {
  const NasehAppBar({
    super.key,
    this.title = '',
    this.action,
    this.showBack,
    this.balanced = true,
    this.onBack,
  });

  final String title;
  final Widget? action;

  /// Defaults to whether there is anywhere to go back to.
  final bool? showBack;

  /// Keeps the title centred on the page when there is no action. Some frames
  /// let it centre in the room beside the back button instead.
  final bool balanced;

  /// Replaces going back one page. Shows the back button on its own.
  final VoidCallback? onBack;

  static const _side = 40.0;

  @override
  Size get preferredSize => const Size.fromHeight(56);

  @override
  Widget build(BuildContext context) {
    final local = Navigator.of(context);
    final root = Navigator.of(context, rootNavigator: true);
    final back =
        onBack != null || (showBack ?? (local.canPop() || root.canPop()));
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
        child: Row(
          children: [
            SizedBox(
              width: _side,
              child: back
                  ? NasehIconButton(
                      icon: rtl ? Lucide.chevronRight : Lucide.chevronLeft,
                      tooltip: 'رجوع',
                      onPressed:
                          onBack ??
                          () {
                            if (local.canPop()) {
                              local.maybePop();
                            } else {
                              root.maybePop();
                            }
                          },
                    )
                  : null,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: NasehText(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: NasehType.h2.copyWith(
                  color: NasehPalette.of(context).ink,
                ),
              ),
            ),
            if (action != null || balanced) ...[
              const SizedBox(width: 12),
              action ?? const SizedBox(width: _side),
            ],
          ],
        ),
      ),
    );
  }
}

/// The large title of a top-level page, with its round actions.
class PageHeader extends StatelessWidget {
  const PageHeader({
    super.key,
    required this.title,
    this.actions = const [],
    this.subtitle,
  });

  final String title;
  final String? subtitle;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(child: NasehText(title, style: NasehType.h1)),
            for (final action in actions) ...[
              const SizedBox(width: 10),
              action,
            ],
          ],
        ),
        if (subtitle != null)
          NasehText(
            subtitle!,
            style: NasehType.body.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
      ],
    );
  }
}
