import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/tour/tour_scope.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../auth/application/session_controller.dart';
import '../../auth/presentation/setup_screen.dart';
import '../../auth/presentation/setup/salary_step.dart';
import '../../auth/presentation/onboarding/onboarding_screen.dart';
import '../../finance/application/finance_providers.dart';
import '../../categories/presentation/categories_screen.dart';
import '../../capture/presentation/bank_sms_scan.dart';
import '../../capture/presentation/capture_flow.dart';
import '../../capture/presentation/sms_auto_record_panel.dart';
import '../../lock/data/biometrics.dart';
import '../../lock/data/pin_store.dart';
import '../../offline/presentation/outbox_text.dart';
import '../../offline/presentation/pending_screen.dart';
import '../../offline/data/transaction_drafts.dart';
import '../../push/native_push_settings.dart';
import '../../subscription/data/subscription_models.dart';
import '../application/balance_visibility.dart';
import '../data/settings_export.dart';
import 'settings_widgets.dart';
import '../../../core/localization/app_language.dart';

final _biometricStateProvider =
    FutureProvider.autoDispose<(bool available, bool enabled)>((ref) async {
      final available = await ref.watch(biometricsProvider).isAvailable();
      final enabled = await ref.watch(pinStoreProvider).biometricEnabled();
      return (available, enabled);
    });

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  bool _busy = false;

  void _replayTour() {
    final tour = ref.read(appTourProvider.notifier);
    context.go('/');
    WidgetsBinding.instance.addPostFrameCallback((_) => tour.start());
  }

  String _text(String ar, String en) {
    final translated = nasehTranslate(context, ar);
    return translated == ar &&
            Localizations.localeOf(context).languageCode == 'en'
        ? en
        : translated;
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } on ApiException catch (error) {
      if (mounted) {
        _message(
          _text(
            error.message,
            'Could not complete the request. Please try again.',
          ),
        );
      }
    } on Object {
      if (mounted) {
        _message(
          _text(
            'حصلت مشكلة. جرّب تاني.',
            'Something went wrong. Please try again.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signOut({bool everywhere = false}) async {
    if (!await _confirmLeavingPending()) return;
    await _run(
      () => ref.read(sessionProvider.notifier).signOut(everywhere: everywhere),
    );
  }

  /// Items still on the phone only upload once this user signs in again here.
  Future<bool> _confirmLeavingPending() async {
    final owner = ref.read(meProvider).user.id;
    final items = await ref.read(transactionDraftStoreProvider).list(owner);
    if (!mounted) return false;
    if (items.isEmpty) return true;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        content: Text(signOutWarning(context, items.length)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(_text('إلغاء', 'Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(_text('اخرج', 'Sign out')),
          ),
        ],
      ),
    );
    return confirmed == true && mounted;
  }

  void _message(String message) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: Text(message)));

  Future<String?> _pick(
    String title,
    Map<String, String> options,
    String current,
  ) => showChoiceSheet<String>(
    context,
    title: title,
    selected: current,
    choices: [
      for (final option in options.entries)
        (value: option.key, title: option.value, subtitle: null),
    ],
  );

  Future<void> _preference(
    String key,
    String title,
    Map<String, String> options,
    String current,
  ) async {
    final selected = await _pick(title, options, current);
    if (!mounted || selected == null || selected == current) return;
    await _run(
      () =>
          ref.read(sessionProvider.notifier).updatePreferences({key: selected}),
    );
  }

  Future<void> _currency(String current) async {
    final selected = await _pick(
      _text('العملة الأساسية', 'Base currency'),
      currencies,
      current,
    );
    if (!mounted || selected == null || selected == current) return;
    await _run(
      () => ref.read(sessionProvider.notifier).updateProfile({
        'currency': selected,
      }),
    );
  }

  Future<void> _salaryDay(int? current) async {
    final day = await showSalaryDayDialog(context, current);
    if (!mounted || day == null || day == current) return;
    await _run(() async {
      await ref.read(sessionProvider.notifier).updateProfile({
        'salaryDay': day,
      });
      ref.invalidate(dashboardProvider);
      ref.invalidate(planProvider);
    });
  }

  Future<void> _export() async {
    if (!ref.read(meProvider).subscription.limits.exports) {
      await showDialog<void>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: Text(_text('التصدير غير متاح', 'Export unavailable')),
          content: Text(
            _text(
              'التصدير مش متاح دلوقتي. جرّب بعد شوية.',
              'Export is unavailable on your current plan.',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog),
              child: Text(_text('إغلاق', 'Close')),
            ),
          ],
        ),
      );
      return;
    }
    final selected = await _pick(_text('صيغة التصدير', 'Export format'), const {
      'csv': 'CSV',
      'xlsx': 'Excel (.xlsx)',
    }, '');
    if (!mounted || selected == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(_text('تصدير العمليات؟', 'Export transactions?')),
        content: Text(
          _text(
            'الملف هيحتوي على بيانات عملياتك المالية.',
            'The file will contain your financial transactions.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(_text('إلغاء', 'Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(_text('تصدير', 'Export')),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    await _run(() async {
      final file = await ref
          .read(settingsExportRepositoryProvider)
          .transactions(TransactionExportFormat.values.byName(selected));
      final saved = await ref.read(exportFileSaverProvider).save(file);
      if (mounted && saved) _message(_text('تم حفظ الملف.', 'File saved.'));
    });
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) =>
          _DeleteConfirmation(english: _text('نعم', 'yes') == 'yes'),
    );
    if (!mounted || confirmed != true) return;
    await _run(() async {
      try {
        await ref.read(sessionProvider.notifier).deleteAccount();
      } on ApiException catch (error) {
        if (error.status != 403 ||
            error.details['reason'] != 'RECENT_SIGN_IN_REQUIRED') {
          rethrow;
        }
        if (!mounted) return;
        final signOut = await showDialog<bool>(
          context: context,
          builder: (dialog) => AlertDialog(
            title: Text(_text('محتاج تسجّل الدخول تاني', 'Sign in again')),
            content: Text(
              _text(
                'لحماية حسابك، اخرج وسجّل الدخول تاني قبل الحذف. لازم تحذف الحساب خلال 10 دقايق من تسجيل الدخول.',
                'For your security, sign out and sign in again before deleting. Delete the account within 10 minutes of signing in.',
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialog, false),
                child: Text(_text('إلغاء', 'Cancel')),
              ),
              TextButton(
                onPressed: () => Navigator.pop(dialog, true),
                child: Text(_text('اخرج', 'Sign out')),
              ),
            ],
          ),
        );
        if (signOut == true && mounted) {
          if (!await _confirmLeavingPending()) return;
          await ref.read(sessionProvider.notifier).signOut();
        }
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final me = ref.watch(meProvider);
    final user = me.user;
    final biometric = ref.watch(_biometricStateProvider).value;
    final hidden = ref.watch(balanceVisibilityProvider).value;
    final currency = storedName(currencies[user.currency] ?? user.currency);
    final english = user.locale == 'en';
    final subtitle = [
      if (user.salaryDay != null)
        english
            ? 'Month starts on day ${user.salaryDay}'
            : tr(
                'بداية الشهر يوم ${user.salaryDay}',
                'Month starts on day ${user.salaryDay}',
              ),
      currency,
    ].join(' · ');
    final themes = {
      'system': _text('حسب الجهاز', 'System'),
      'light': _text('فاتح', 'Light'),
      'dark': _text('داكن', 'Dark'),
    };

    return TourScope(
      child: Scaffold(
        appBar: NasehAppBar(title: _text('الإعدادات', 'Settings')),
        body: AbsorbPointer(
          absorbing: _busy,
          child: ListView(
            scrollCacheExtent: const ScrollCacheExtent.pixels(tourCacheExtent),
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
            children: [
              ProfileCard(
                name: user.name ?? '',
                subtitle: subtitle,
                premium: me.subscription.planCode != PlanCode.free,
              ),
              const SizedBox(height: 12),
              SettingsSection(
                title: _text('الأمان', 'Security'),
                rows: [
                  SettingsRow(
                    key: AppTourAnchors.settingsPin,
                    icon: Lucide.lock,
                    label: _text('الرمز السري', 'Passcode'),
                    trailing: const SettingsChevron(),
                    onTap: () => context.push('/settings/pin'),
                  ),
                  SettingsRow(
                    icon: Lucide.shield,
                    label: _text('أمان الحساب', 'Account security'),
                    trailing: const SettingsChevron(),
                    onTap: () => context.push('/settings/security'),
                  ),
                  if (biometric != null && biometric.$1)
                    SettingsRow(
                      icon: Lucide.finger,
                      label: _text('البصمة / Face ID', 'Biometrics / Face ID'),
                      trailing: NasehToggle(
                        value: biometric.$2,
                        onChanged: (enabled) => _run(() async {
                          if (enabled &&
                              !await ref
                                  .read(biometricsProvider)
                                  .authenticate()) {
                            return;
                          }
                          await ref
                              .read(pinStoreProvider)
                              .setBiometricEnabled(enabled: enabled);
                          ref.invalidate(_biometricStateProvider);
                        }),
                      ),
                    ),
                  SettingsRow(
                    icon: Lucide.eyeOff,
                    label: _text('اخفي الأرصدة', 'Hide balances'),
                    trailing: NasehToggle(
                      value: hidden ?? false,
                      onChanged: (value) => _run(
                        () => ref
                            .read(balanceVisibilityProvider.notifier)
                            .setHidden(value),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SettingsSection(
                title: _text('التسجيل التلقائي', 'Automatic recording'),
                rows: [
                  SettingsRow(
                    icon: Lucide.sms,
                    label: _text(
                      'رسايل البنوك وكشف الحساب',
                      'Bank messages and statements',
                    ),
                    accentTile: true,
                    trailing: const SettingsChevron(),
                    onTap: () => openCapture(context),
                  ),
                  if (bankSmsScanAvailable)
                    SettingsRow(
                      key: AppTourAnchors.settingsSms,
                      icon: Lucide.repeat,
                      label: _text(
                        'سجّل العمليات من رسايل البنك تلقائيًا',
                        'Record bank messages automatically',
                      ),
                      trailing: const SettingsChevron(),
                      onTap: () => Navigator.of(context).push<void>(
                        MaterialPageRoute(
                          builder: (_) => const SmsAutoRecordScreen(),
                        ),
                      ),
                    ),
                  SettingsRow(
                    icon: Lucide.send,
                    label: _text('ناصح على تليجرام', 'Naseh on Telegram'),
                    trailing: const SettingsChevron(),
                    onTap: () => context.push('/telegram'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SettingsSection(
                title: _text('عام', 'General'),
                rows: [
                  SettingsRow(
                    icon: Lucide.globe,
                    label: _text('اللغة', 'Language'),
                    trailing: SettingsValue(english ? 'English' : 'العربي'),
                    onTap: () => _preference(
                      'locale',
                      _text('اللغة', 'Language'),
                      const {'ar': 'العربية', 'en': 'English'},
                      user.locale,
                    ),
                  ),
                  SettingsRow(
                    key: AppTourAnchors.settingsTour,
                    icon: Lucide.spark,
                    label: _text('جولة في التطبيق', 'App tour'),
                    trailing: const SettingsChevron(),
                    onTap: _replayTour,
                  ),
                  SettingsRow(
                    icon: Lucide.info,
                    label: _text('مقدمة عن ناصح', 'Intro to Naseh'),
                    trailing: const SettingsChevron(),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (routeContext) => OnboardingScreen(
                          onDone: () => Navigator.pop(routeContext),
                        ),
                      ),
                    ),
                  ),
                  SettingsRow(
                    key: AppTourAnchors.settingsExport,
                    icon: Lucide.download,
                    label: _text(
                      'تصدير بياناتي (Excel)',
                      'Export transactions',
                    ),
                    trailing: const SettingsChevron(),
                    onTap: _export,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SettingsSection(
                rows: [
                  SettingsRow(
                    icon: Lucide.trash,
                    label: _text(
                      'امسح حسابي وكل بياناتي',
                      'Delete my account and all data',
                    ),
                    danger: true,
                    trailing: SettingsChevron(
                      color: context.tone(NasehColors.danger500),
                    ),
                    onTap: _delete,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SettingsSection(
                title: _text('تفضيلات التطبيق', 'App preferences'),
                rows: [
                  SettingsRow(
                    key: AppTourAnchors.settingsTheme,
                    icon: Lucide.settings,
                    label: _text('المظهر', 'Appearance'),
                    trailing: SettingsValue(
                      themes[user.theme] ?? themes['system']!,
                    ),
                    onTap: () => _preference(
                      'theme',
                      _text('المظهر', 'Appearance'),
                      themes,
                      user.theme,
                    ),
                  ),
                  SettingsRow(
                    icon: Lucide.tag,
                    label: _text('الفئات', 'Categories'),
                    trailing: const SettingsChevron(),
                    onTap: () => openCategories(context),
                  ),
                  SettingsRow(
                    icon: Lucide.receipt,
                    label: _text('عمليات في انتظار الرفع', 'Waiting to upload'),
                    trailing: const SettingsChevron(),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const PendingScreen(),
                      ),
                    ),
                  ),
                  SettingsRow(
                    icon: Lucide.crown,
                    label: _text('الاشتراك', 'Subscription'),
                    trailing: const SettingsChevron(),
                    onTap: () => context.push('/subscription'),
                  ),
                  SettingsRow(
                    icon: Lucide.calendar,
                    label: _text('يوم القبض', 'Salary day'),
                    trailing: SettingsValue(user.salaryDay?.toString() ?? '—'),
                    onTap: () => _salaryDay(user.salaryDay),
                  ),
                  SettingsRow(
                    icon: Lucide.cash,
                    label: _text('العملة الأساسية', 'Base currency'),
                    trailing: SettingsValue(currency),
                    onTap: () => _currency(user.currency),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SettingsSection(
                title: _text('الإشعارات', 'Notifications'),
                rows: [NativePushSettings(userId: user.id)],
              ),
              const SizedBox(height: 24),
              NasehButton(
                label: _text('اخرج', 'Sign out'),
                variant: NasehButtonVariant.secondary,
                icon: Lucide.logout,
                onPressed: () => _signOut(),
              ),
              const SizedBox(height: 10),
              NasehButton(
                label: _text('اخرج من كل الأجهزة', 'Sign out of all devices'),
                variant: NasehButtonVariant.danger,
                onPressed: () => _signOut(everywhere: true),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DeleteConfirmation extends StatefulWidget {
  const _DeleteConfirmation({required this.english});
  final bool english;

  @override
  State<_DeleteConfirmation> createState() => _DeleteConfirmationState();
}

class _DeleteConfirmationState extends State<_DeleteConfirmation> {
  String _input = '';
  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(
      widget.english
          ? 'Delete account?'
          : tr('تمسح حسابك؟', 'Delete your account?'),
    ),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          widget.english
              ? 'This permanently deletes your account and data. Type DELETE to confirm.'
              : 'ده هيمسح حسابك وبياناتك نهائيًا. اكتب DELETE للتأكيد.',
        ),
        const SizedBox(height: 12),
        TextField(
          textDirection: TextDirection.ltr,
          onChanged: (value) => setState(() => _input = value),
          decoration: const InputDecoration(hintText: 'DELETE'),
        ),
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(widget.english ? 'Cancel' : tr('إلغاء', 'Cancel')),
      ),
      TextButton(
        onPressed: _input == 'DELETE'
            ? () => Navigator.pop(context, true)
            : null,
        child: Text(
          widget.english ? 'Delete' : tr('امسح', 'Delete'),
          style: TextStyle(color: context.tone(NasehColors.danger600)),
        ),
      ),
    ],
  );
}
