import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../data/notifications_repository.dart';

class NotificationRow extends StatelessWidget {
  const NotificationRow({
    super.key,
    required this.item,
    required this.route,
    required this.onTap,
    required this.onDelete,
  });

  final NasehNotification item;
  final String? route;
  final VoidCallback onTap;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final (icon, tone) = switch (item.kind) {
      NasehNotificationKind.budget => (Lucide.alert, 'amber'),
      NasehNotificationKind.price => (Lucide.gold, 'amber'),
      NasehNotificationKind.reminder => (Lucide.calendar, 'violet'),
      NasehNotificationKind.general => (Lucide.sms, 'green'),
    };
    final content = InkWell(
      onTap: item.read && route == null ? null : onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconBadge(icon: icon, tone: tone),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.title, style: NasehType.bodyStrong),
                  const SizedBox(height: 2),
                  Text(
                    item.body,
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatTime(item.createdAt),
                  style: NasehType.micro.copyWith(
                    color: NasehPalette.of(context).subtle,
                  ),
                ),
                const SizedBox(height: 6),
                if (!item.read)
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      color: NasehColors.brand500,
                      shape: BoxShape.circle,
                    ),
                    child: SizedBox.square(dimension: 8),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
    return RowWithActions(
      actions: [
        RowAction(
          icon: Lucide.trash,
          label: '${tr('امسح الإشعار', 'Delete notification')}: ${item.title}',
          onPressed: onDelete,
        ),
      ],
      child: content,
    );
  }
}
