import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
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
    final user = ref.watch(meProvider).user;
    final biometric = ref.watch(_biometricStateProvider).value;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        children: [
          const PageHeader(title: 'الإعدادات'),
          Card(
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 20,
                vertical: 8,
              ),
              leading: CircleAvatar(
                backgroundColor: NasehColors.brand500,
                foregroundColor: Colors.white,
                child: Text(user.name?.characters.first ?? '؟'),
              ),
              title: Text(user.name ?? '', style: NasehTextStyles.h3),
              subtitle: Text(
                formatPhone(user.phone).isEmpty
                    ? (user.email ?? '')
                    : formatPhone(user.phone),
                textDirection: TextDirection.ltr,
                textAlign: TextAlign.end,
              ),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const LucideIcon(Lucide.crown),
                  title: const Text('الاشتراك'),
                  trailing: const LucideIcon(Lucide.chevronLeft),
                  onTap: () => context.push('/subscription'),
                ),
                ListTile(
                  leading: const LucideIcon(Lucide.cash),
                  title: const Text('العملة الأساسية'),
                  trailing: Text(currencies[user.currency] ?? user.currency),
                  onTap: () => _pickCurrency(context, ref, user.currency),
                ),
                if (biometric != null && biometric.$1)
                  SwitchListTile(
                    secondary: const LucideIcon(Lucide.finger),
                    title: const Text('افتح بالبصمة'),
                    value: biometric.$2,
                    onChanged: (enabled) async {
                      await ref
                          .read(pinStoreProvider)
                          .setBiometricEnabled(enabled: enabled);
                      ref.invalidate(_biometricStateProvider);
                    },
                  ),
              ],
            ),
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
