import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../soon/coming_soon_screen.dart';
import '../../capture/presentation/capture_flow.dart';
import '../../subscription/data/subscription_models.dart';
import '../../push/native_push_settings.dart';
import 'settings_widgets.dart';
import '../../auth/application/session_controller.dart';
import '../../auth/presentation/setup_screen.dart';
import '../../lock/data/biometrics.dart';
import '../../lock/data/pin_store.dart';

final _biometricStateProvider =
    FutureProvider.autoDispose<(bool available, bool enabled)>((ref) async {
      final available = await ref.watch(biometricsProvider).isAvailable();
      final enabled = await ref.watch(pinStoreProvider).biometricEnabled();
      return (available, enabled);
    });

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  Future<void> _guard(
    BuildContext context,
    Future<void> Function() action,
  ) async {
    try {
      await action();
    } on ApiException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  Future<void> _pickCurrency(
    BuildContext context,
    WidgetRef ref,
    String current,
  ) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (_) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const SheetHeader(title: 'العملة الأساسية'),
            for (final entry in currencies.entries)
              ListTile(
                title: Text(entry.value),
                trailing: entry.key == current
                    ? const LucideIcon(
                        Lucide.check,
                        color: NasehColors.brand500,
                      )
                    : null,
                onTap: () => Navigator.pop(context, entry.key),
              ),
          ],
        ),
      ),
    );
    if (picked != null && picked != current && context.mounted) {
      await _guard(
        context,
        () => ref.read(sessionProvider.notifier).updateProfile({
          'currency': picked,
        }),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final me = ref.watch(meProvider);
    final user = me.user;
    final biometric = ref.watch(_biometricStateProvider).value;
    final currency = currencies[user.currency] ?? user.currency;
    final subtitle = [
      if (user.salaryDay != null) 'بداية الشهر يوم ${user.salaryDay}',
      currency,
    ].join(' · ');

    return Scaffold(
      appBar: const NasehAppBar(title: 'الإعدادات'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
        children: [
          ProfileCard(
            name: user.name ?? '',
            subtitle: subtitle,
            premium: me.subscription.planCode != PlanCode.free,
          ),
          const SizedBox(height: 12),
          SettingsSection(
            title: 'الأمان',
            rows: [
              const SettingsRow(
                icon: Lucide.lock,
                label: 'الرمز السري',
                trailing: SettingsValue('6 أرقام'),
              ),
              if (biometric != null && biometric.$1)
                SettingsRow(
                  icon: Lucide.finger,
                  label: 'البصمة / Face ID',
                  trailing: NasehToggle(
                    value: biometric.$2,
                    onChanged: (enabled) async {
                      await ref
                          .read(pinStoreProvider)
                          .setBiometricEnabled(enabled: enabled);
                      ref.invalidate(_biometricStateProvider);
                    },
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          SettingsSection(
            title: 'الإشعارات',
            rows: [NativePushSettings(userId: user.id)],
          ),
          const SizedBox(height: 12),
          SettingsSection(
            title: 'التسجيل التلقائي',
            rows: [
              SettingsRow(
                icon: Lucide.sms,
                label: 'قراءة رسايل البنوك',
                accentTile: true,
                trailing: const SettingsChevron(),
                onTap: () => openCapture(context),
              ),
              SettingsRow(
                icon: Lucide.send,
                label: 'ناصح على تليجرام',
                trailing: const SettingsChevron(),
                onTap: () => context.push('/telegram'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SettingsSection(
            title: 'عام',
            rows: [
              SettingsRow(
                icon: Lucide.crown,
                label: 'الاشتراك',
                trailing: const SettingsChevron(),
                onTap: () => context.push('/subscription'),
              ),
              SettingsRow(
                icon: Lucide.cash,
                label: 'العملة الأساسية',
                trailing: SettingsValue(currency),
                onTap: () => _pickCurrency(context, ref, user.currency),
              ),
              const SettingsRow(
                icon: Lucide.globe,
                label: 'اللغة',
                trailing: SettingsValue('العربي'),
              ),
              SettingsRow(
                icon: Lucide.download,
                label: 'تصدير بياناتي (Excel)',
                trailing: const SettingsChevron(),
                onTap: () => SoonFeature.dataExport.open(context),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SettingsSection(
            rows: [
              SettingsRow(
                icon: Lucide.trash,
                label: 'امسح حسابي وكل بياناتي',
                danger: true,
                trailing: const SettingsChevron(color: NasehColors.danger500),
                onTap: () => SoonFeature.accountDelete.open(context),
              ),
            ],
          ),
          const SizedBox(height: 24),
          NasehButton(
            label: 'اخرج',
            variant: NasehButtonVariant.secondary,
            icon: Lucide.logout,
            onPressed: () => _guard(
              context,
              () => ref.read(sessionProvider.notifier).signOut(),
            ),
          ),
          const SizedBox(height: 10),
          NasehButton(
            label: 'اخرج من كل الأجهزة',
            variant: NasehButtonVariant.danger,
            onPressed: () => _guard(
              context,
              () =>
                  ref.read(sessionProvider.notifier).signOut(everywhere: true),
            ),
          ),
        ],
      ),
    );
  }
}
