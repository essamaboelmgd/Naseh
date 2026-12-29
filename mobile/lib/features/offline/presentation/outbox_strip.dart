import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/connection_state.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../application/transaction_outbox.dart';
import 'outbox_text.dart';
import 'pending_screen.dart';

/// Whether [OutboxStrip] has something to say.
final outboxNoticeProvider = Provider<bool>(
  (ref) =>
      ref.watch(connectionProvider.select((state) => state.offline)) ||
      (ref.watch(outboxItemsProvider).value ?? const []).isNotEmpty,
);

/// Says that figures are not live, or that something still has to upload.
/// Takes no room when there is nothing to say.
class OutboxStrip extends ConsumerWidget {
  const OutboxStrip({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final connection = ref.watch(connectionProvider);
    final items = ref.watch(outboxItemsProvider).value ?? const [];
    final waiting = items.where((item) => item.isWaiting).length;
    final review = items.length - waiting;
    if (!connection.offline && items.isEmpty) return const SizedBox.shrink();

    final palette = NasehPalette.of(context);
    void open() => Navigator.of(
      context,
      rootNavigator: true,
    ).push(MaterialPageRoute<void>(builder: (_) => const PendingScreen()));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        if (review > 0)
          _Line(
            icon: Lucide.alert,
            iconColor: context.tone(NasehColors.danger500),
            label: reviewLabel(context, review),
            onTap: open,
          ),
        if (connection.offline || waiting > 0)
          _Line(
            icon: Lucide.clock,
            iconColor: palette.muted,
            label: [
              if (connection.offline)
                offlineLabel(context, connection.shownFrom),
              if (waiting > 0) '${waitingLabel(context, waiting)}.',
            ].join(' '),
            onTap: waiting > 0 ? open : null,
          ),
      ],
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.onTap,
  });

  final LucideIconData icon;
  final Color iconColor;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      liveRegion: true,
      button: onTap != null,
      child: NasehCard(
        color: palette.soft,
        bordered: false,
        radius: NasehShape.field,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        onTap: onTap,
        child: Row(
          spacing: 10,
          children: [
            LucideIcon(icon, size: 18, color: iconColor),
            Expanded(
              child: Text(
                label,
                style: NasehType.captionMedium.copyWith(color: palette.ink),
              ),
            ),
            if (onTap != null)
              LucideIcon(
                Directionality.of(context) == TextDirection.rtl
                    ? Lucide.chevronLeft
                    : Lucide.chevronRight,
                size: 16,
                color: palette.muted,
              ),
          ],
        ),
      ),
    );
  }
}
