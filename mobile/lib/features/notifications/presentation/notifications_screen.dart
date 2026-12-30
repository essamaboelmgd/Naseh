import 'dart:async';

import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../data/notifications_repository.dart';
import '../application/notification_route.dart';
import '../../../core/localization/app_language.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({
    super.key,
    this.clock = DateTime.now,
    this.onSettings,
    this.onOpen,
  });

  final DateTime Function() clock;
  final VoidCallback? onSettings;

  /// Opens the page a notification points to.
  final ValueChanged<String>? onOpen;

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  NotificationsPage? _page;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final page = await ref.read(notificationsRepositoryProvider).load();
      if (mounted) setState(() => _page = page);
    } on Object catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _read(NasehNotification item) async {
    if (_busy || item.read || _page == null) return;
    setState(() => _busy = true);
    try {
      final updated = await ref
          .read(notificationsRepositoryProvider)
          .read(item.id);
      if (mounted) {
        final page = _page!;
        setState(() {
          _page = NotificationsPage(
            items: [
              for (final entry in page.items)
                if (entry.id == updated.id) updated else entry,
            ],
            unreadCount: updated.read
                ? (page.unreadCount - 1).clamp(0, page.unreadCount)
                : page.unreadCount,
          );
        });
      }
    } on Object catch (error) {
      if (mounted) _showError(error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _open(NasehNotification item, String? route) {
    unawaited(_read(item));
    if (route != null) widget.onOpen?.call(route);
  }

  Future<void> _readAll() async {
    if (_busy || _page == null || _page!.unreadCount == 0) return;
    setState(() => _busy = true);
    try {
      final count = await ref.read(notificationsRepositoryProvider).readAll();
      if (mounted) {
        setState(() {
          _page = NotificationsPage(
            unreadCount: count,
            items: [for (final item in _page!.items) item.asRead()],
          );
        });
      }
    } on Object catch (error) {
      if (mounted) _showError(error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _showError(Object error) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(errorMessage(error))));
  }

  Future<void> _menu() async {
    final action = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const LucideIcon(Lucide.check),
              title: const NasehText('تحديد الكل كمقروء'),
              enabled: !_busy && (_page?.unreadCount ?? 0) > 0,
              onTap: () => Navigator.pop(context, 'read'),
            ),
            if (widget.onSettings != null)
              ListTile(
                leading: const LucideIcon(Lucide.settings),
                title: const NasehText('إعدادات الإشعارات'),
                onTap: () => Navigator.pop(context, 'settings'),
              ),
          ],
        ),
      ),
    );
    if (!mounted) return;
    if (action == 'read') await _readAll();
    if (action == 'settings') widget.onSettings?.call();
  }

  @override
  Widget build(BuildContext context) {
    final page = _page;
    return Scaffold(
      appBar: NasehAppBar(
        title: 'الإشعارات',
        showBack: true,
        action: NasehIconButton(
          icon: Lucide.settings,
          tooltip: 'إعدادات الإشعارات',
          onPressed: _menu,
        ),
      ),
      body: SafeArea(
        top: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: page == null
                ? AsyncBody(error: _error, onRetry: _load)
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
                      children: [
                        if (page.items.isEmpty)
                          const NasehCard(
                            child: NasehText('مفيش إشعارات لسه.'),
                          ),
                        for (final group in _groups(page.items, widget.clock()))
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  group.key,
                                  style: NasehType.captionMedium.copyWith(
                                    color: NasehPalette.of(context).muted,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                NasehCard(
                                  radius: 20,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 16,
                                    vertical: 2,
                                  ),
                                  child: Column(
                                    children: [
                                      for (final item in group.value)
                                        _NotificationRow(
                                          item: item,
                                          route: notificationRoute(item.link),
                                          onTap: () => _open(
                                            item,
                                            notificationRoute(item.link),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        if (_error != null)
                          TextButton(onPressed: _load, child: Text(_error!)),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}

List<MapEntry<String, List<NasehNotification>>> _groups(
  List<NasehNotification> items,
  DateTime now,
) {
  final sorted = [...items]..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  final today = DateTime(now.year, now.month, now.day);
  final yesterday = DateTime(now.year, now.month, now.day - 1);
  final groups = <String, List<NasehNotification>>{};
  for (final item in sorted) {
    final date = DateTime(
      item.createdAt.year,
      item.createdAt.month,
      item.createdAt.day,
    );
    final label = date == today
        ? tr('النهارده', 'Today')
        : date == yesterday
        ? tr('امبارح', 'Yesterday')
        : '${date.day}/${date.month}/${date.year}';
    (groups[label] ??= []).add(item);
  }
  return groups.entries.toList(growable: false);
}

class _NotificationRow extends StatelessWidget {
  const _NotificationRow({
    required this.item,
    required this.route,
    required this.onTap,
  });

  final NasehNotification item;
  final String? route;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (icon, tone) = switch (item.kind) {
      NasehNotificationKind.budget => (Lucide.alert, 'amber'),
      NasehNotificationKind.price => (Lucide.gold, 'amber'),
      NasehNotificationKind.reminder => (Lucide.calendar, 'violet'),
      NasehNotificationKind.general => (Lucide.sms, 'green'),
    };
    return InkWell(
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
  }
}
