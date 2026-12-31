import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../auth/data/auth_models.dart';
import '../../auth/presentation/onboarding/onboarding_screen.dart';
import '../../capture/presentation/bank_sms_scan.dart';
import '../../capture/presentation/capture_flow.dart';
import '../../capture/presentation/sms_auto_record_panel.dart';
import '../../categories/presentation/categories_screen.dart';
import '../../lock/data/biometrics.dart';
import '../../lock/data/pin_store.dart';
import '../../offline/presentation/pending_screen.dart';
import '../../push/native_push_settings.dart';
import '../application/balance_visibility.dart';
import 'settings_widgets.dart';

final _biometricStateProvider =
    FutureProvider.autoDispose<(bool available, bool enabled)>((ref) async {
      final available = await ref.watch(biometricsProvider).isAvailable();
      final enabled = await ref.watch(pinStoreProvider).biometricEnabled();
      return (available, enabled);
    });

/// Runs a change while the page is blocked, reporting a failure to the user.
typedef SettingsRunner = Future<void> Function(Future<void> Function() action);

Future<void> _show(BuildContext context, Widget page) =>
    Navigator.of(context).push<void>(MaterialPageRoute(builder: (_) => page));

class AccountSettings extends StatelessWidget {
  const AccountSettings({
    super.key,
    required this.user,
    required this.currency,
    required this.onSalaryDay,
    required this.onCurrency,
  });

  final User user;
  final String currency;
  final VoidCallback onSalaryDay;
  final VoidCallback onCurrency;

  @override
  Widget build(BuildContext context) => SettingsSection(
    title: 'الحساب',
    rows: [
      SettingsRow(
        icon: Lucide.crown,
        label: 'الاشتراك',
        trailing: const SettingsChevron(),
        onTap: () => context.push('/subscription'),
      ),
      SettingsRow(
        icon: Lucide.calendar,
        label: 'يوم القبض',
        trailing: SettingsValue(user.salaryDay?.toString() ?? '—'),
        onTap: onSalaryDay,
      ),
      SettingsRow(
        icon: Lucide.cash,
        label: 'العملة الأساسية',
        trailing: SettingsValue(currency),
        onTap: onCurrency,
      ),
      SettingsRow(
        icon: Lucide.shield,
        label: 'أمان الحساب',
        trailing: const SettingsChevron(),
        onTap: () => context.push('/settings/security'),
      ),
    ],
  );
}

class SecuritySettings extends ConsumerWidget {
  const SecuritySettings({super.key, required this.run});

  final SettingsRunner run;

  Future<void> _setBiometric(WidgetRef ref, bool enabled) async {
    if (enabled && !await ref.read(biometricsProvider).authenticate()) return;
    await ref.read(pinStoreProvider).setBiometricEnabled(enabled: enabled);
    ref.invalidate(_biometricStateProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final biometric = ref.watch(_biometricStateProvider).value;
    final hidden = ref.watch(balanceVisibilityProvider).value;
    return SettingsSection(
      title: 'الأمان',
      rows: [
        SettingsRow(
          key: AppTourAnchors.settingsPin,
          icon: Lucide.lock,
          label: 'الرمز السري',
          trailing: const SettingsChevron(),
          onTap: () => context.push('/settings/pin'),
        ),
        if (biometric case (true, final enabled))
          SettingsRow(
            icon: Lucide.finger,
            label: 'البصمة / Face ID',
            trailing: NasehToggle(
              value: enabled,
              onChanged: (value) => run(() => _setBiometric(ref, value)),
            ),
          ),
        SettingsRow(
          icon: Lucide.eyeOff,
          label: 'اخفي الأرصدة',
          trailing: NasehToggle(
            value: hidden ?? false,
            onChanged: (value) => run(
              () =>
                  ref.read(balanceVisibilityProvider.notifier).setHidden(value),
            ),
          ),
        ),
      ],
    );
  }
}

class AppSettings extends StatelessWidget {
  const AppSettings({
    super.key,
    required this.user,
    required this.languageName,
    required this.themeName,
    required this.onLanguage,
    required this.onTheme,
    required this.onTour,
  });

  final User user;
  final String languageName;
  final String themeName;
  final VoidCallback onLanguage;
  final VoidCallback onTheme;
  final VoidCallback onTour;

  @override
  Widget build(BuildContext context) => SettingsSection(
    title: 'التطبيق',
    rows: [
      SettingsRow(
        icon: Lucide.globe,
        label: 'اللغة',
        trailing: SettingsValue(languageName),
        onTap: onLanguage,
      ),
      SettingsRow(
        key: AppTourAnchors.settingsTheme,
        icon: Lucide.moon,
        label: 'المظهر',
        trailing: SettingsValue(themeName),
        onTap: onTheme,
      ),
      NativePushSettings(userId: user.id),
      SettingsRow(
        key: AppTourAnchors.settingsTour,
        icon: Lucide.spark,
        label: 'جولة في التطبيق',
        trailing: const SettingsChevron(),
        onTap: onTour,
      ),
      SettingsRow(
        icon: Lucide.info,
        label: 'مقدمة عن ناصح',
        trailing: const SettingsChevron(),
        onTap: () => Navigator.of(context).push<void>(
          MaterialPageRoute(
            builder: (route) =>
                OnboardingScreen(onDone: () => Navigator.pop(route)),
          ),
        ),
      ),
    ],
  );
}

class CaptureSettings extends StatelessWidget {
  const CaptureSettings({super.key});

  @override
  Widget build(BuildContext context) => SettingsSection(
    title: 'التسجيل التلقائي',
    rows: [
      SettingsRow(
        icon: Lucide.sms,
        label: 'رسايل البنوك وكشف الحساب',
        accentTile: true,
        trailing: const SettingsChevron(),
        onTap: () => openCapture(context),
      ),
      if (bankSmsScanAvailable)
        SettingsRow(
          key: AppTourAnchors.settingsSms,
          icon: Lucide.repeat,
          label: 'سجّل العمليات من رسايل البنك تلقائيًا',
          trailing: const SettingsChevron(),
          onTap: () => _show(context, const SmsAutoRecordScreen()),
        ),
      SettingsRow(
        icon: Lucide.send,
        label: 'ناصح على تليجرام',
        trailing: const SettingsChevron(),
        onTap: () => context.push('/telegram'),
      ),
      SettingsRow(
        icon: Lucide.receipt,
        label: 'عمليات في انتظار الرفع',
        trailing: const SettingsChevron(),
        onTap: () => _show(context, const PendingScreen()),
      ),
      SettingsRow(
        icon: Lucide.tag,
        label: 'الفئات',
        trailing: const SettingsChevron(),
        onTap: () => openCategories(context),
      ),
    ],
  );
}

class DataSettings extends StatelessWidget {
  const DataSettings({super.key, required this.onExport});

  final VoidCallback onExport;

  @override
  Widget build(BuildContext context) => SettingsSection(
    title: 'بياناتك',
    rows: [
      SettingsRow(
        key: AppTourAnchors.settingsExport,
        icon: Lucide.download,
        label: 'تصدير بياناتي (Excel)',
        trailing: const SettingsChevron(),
        onTap: onExport,
      ),
    ],
  );
}

class DeleteAccountSettings extends StatelessWidget {
  const DeleteAccountSettings({super.key, required this.onDelete});

  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) => SettingsSection(
    rows: [
      SettingsRow(
        icon: Lucide.trash,
        label: 'امسح حسابي وكل بياناتي',
        danger: true,
        trailing: SettingsChevron(color: context.tone(NasehColors.danger500)),
        onTap: onDelete,
      ),
    ],
  );
}
