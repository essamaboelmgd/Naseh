import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/localization/app_language.dart';

List<String> get smsPermissionSteps => [
  tr('افتح معلومات التطبيق.', 'Open the app info page.'),
  tr('اضغط على القائمة (⋮) فوق.', 'Tap the menu (⋮) at the top.'),
  tr(
    'اختار «السماح بالإعدادات المقيدة».',
    'Choose "Allow restricted settings".',
  ),
  tr(
    'ارجع هنا وفعّل صلاحية الرسايل.',
    'Come back here and turn on the messages permission.',
  ),
];

/// Plain steps for when Android refuses the SMS permission, which a sideloaded
/// build does until "restricted settings" are allowed for it.
class SmsPermissionHelp extends StatelessWidget {
  const SmsPermissionHelp({super.key, this.openSettings});

  /// Opens the system page of this app. Defaults to the native bridge.
  final Future<bool> Function()? openSettings;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return NasehCard(
      color: palette.brandSoft,
      bordered: false,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Row(
            spacing: 10,
            children: [
              LucideIcon(Lucide.lock, color: palette.brandInk),
              Expanded(
                child: NasehText(
                  'إذن الرسايل مقفول على جهازك',
                  style: NasehType.h3.copyWith(color: palette.ink),
                ),
              ),
            ],
          ),
          NasehText(
            'أندرويد بيقفل الإذن ده أحيانًا لو التطبيق اتثبّت من ملف. افتحه كده:',
            style: NasehType.body.copyWith(color: palette.ink),
          ),
          for (final (index, step) in smsPermissionSteps.indexed)
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 10,
              children: [
                NasehText(
                  '${index + 1}.',
                  style: NasehType.bodyStrong.copyWith(color: palette.brandInk),
                ),
                Expanded(
                  child: NasehText(
                    step,
                    style: NasehType.body.copyWith(color: palette.ink),
                  ),
                ),
              ],
            ),
          NasehButton(
            label: 'افتح إعدادات التطبيق',
            icon: Lucide.settings,
            variant: NasehButtonVariant.brand,
            size: NasehButtonSize.medium,
            onPressed: () =>
                (openSettings ?? const NativeCaptureBridge().openAppSettings)(),
          ),
        ],
      ),
    );
  }
}
