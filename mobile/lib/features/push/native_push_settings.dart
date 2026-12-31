import '../../core/localization/naseh_localizations.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/icons/lucide_icon.dart';
import '../../core/widgets/naseh_toggle.dart';
import '../settings/presentation/settings_widgets.dart';
import 'native_push_service.dart';
import '../../core/localization/app_language.dart';

/// Place in the authenticated settings page. No permission is requested on mount.
class NativePushSettings extends ConsumerStatefulWidget {
  const NativePushSettings({super.key, required this.userId});

  final String userId;

  @override
  ConsumerState<NativePushSettings> createState() => _NativePushSettingsState();
}

class _NativePushSettingsState extends ConsumerState<NativePushSettings> {
  late final NativePushService _service;

  @override
  void initState() {
    super.initState();
    _service = ref.read(nativePushServiceProvider);
    unawaited(_service.restore(widget.userId));
  }

  @override
  void didUpdateWidget(covariant NativePushSettings oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.userId != widget.userId) {
      unawaited(_service.restore(widget.userId));
    }
  }

  void _set(bool enabled) =>
      unawaited(enabled ? _service.enable() : _service.disable());

  @override
  Widget build(BuildContext context) => StreamBuilder<NativePushState>(
    stream: _service.changes,
    initialData: _service.state,
    builder: (context, snapshot) {
      final state = snapshot.data ?? _service.state;
      final description = switch (state.phase) {
        NativePushPhase.loading => tr(
          'جاري التحقق من الإشعارات…',
          'Checking notifications…',
        ),
        NativePushPhase.unavailable => tr(
          'الإشعارات على الجهاز غير متاحة حاليًا.',
          'Notifications aren’t available on this device right now.',
        ),
        NativePushPhase.off => tr(
          'إشعارات الجهاز متوقفة. فعّلها لو حابب.',
          'Device notifications are off. Enable them if you want.',
        ),
        NativePushPhase.on => tr(
          'إشعارات الجهاز مفعّلة.',
          'Device notifications are enabled.',
        ),
        NativePushPhase.denied => tr(
          'اسمح بالإشعارات من إعدادات الجهاز وجرّب تاني.',
          'Allow notifications in your device settings and try again.',
        ),
        NativePushPhase.error => tr(
          'تعذّر تحديث الإشعارات. جرّب تاني.',
          'Could not update notifications. Try again.',
        ),
      };
      final interactive =
          state.phase == NativePushPhase.off ||
          state.phase == NativePushPhase.on ||
          state.phase == NativePushPhase.denied;
      return Material(
        type: MaterialType.transparency,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SettingsRow(
              icon: Lucide.bell,
              label: 'إشعارات الجهاز',
              subtitle: description,
              onTap: interactive ? () => _set(!state.enabled) : null,
              trailing: Opacity(
                opacity: interactive ? 1 : 0.45,
                child: NasehToggle(
                  value: state.enabled,
                  onChanged: interactive ? _set : (_) {},
                ),
              ),
            ),
            if (state.phase == NativePushPhase.error)
              TextButton(
                onPressed: () => unawaited(_service.restore(widget.userId)),
                child: const NasehText('جرّب تاني'),
              ),
          ],
        ),
      );
    },
  );
}
