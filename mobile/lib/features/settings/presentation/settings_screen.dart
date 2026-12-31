import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/tour/tour_scope.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../auth/application/session_controller.dart';
import '../../auth/presentation/setup_screen.dart';
import '../../auth/presentation/setup/salary_step.dart';
import '../../finance/application/finance_providers.dart';
import '../../offline/presentation/outbox_text.dart';
import '../../offline/data/transaction_drafts.dart';
import '../../subscription/data/subscription_models.dart';
import '../data/settings_export.dart';
import 'delete_account_dialog.dart';
import 'settings_sections.dart';
import 'settings_widgets.dart';
import '../../../core/localization/app_language.dart';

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
          DeleteAccountDialog(english: _text('نعم', 'yes') == 'yes'),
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
              AccountSettings(
                user: user,
                currency: currency,
                onSalaryDay: () => _salaryDay(user.salaryDay),
                onCurrency: () => _currency(user.currency),
              ),
              const SizedBox(height: 12),
              SecuritySettings(run: _run),
              const SizedBox(height: 12),
              AppSettings(
                user: user,
                languageName: english ? 'English' : 'العربي',
                themeName: themes[user.theme] ?? themes['system']!,
                onLanguage: () => _preference(
                  'locale',
                  _text('اللغة', 'Language'),
                  const {'ar': 'العربية', 'en': 'English'},
                  user.locale,
                ),
                onTheme: () => _preference(
                  'theme',
                  _text('المظهر', 'Appearance'),
                  themes,
                  user.theme,
                ),
                onTour: _replayTour,
              ),
              const SizedBox(height: 12),
              const CaptureSettings(),
              const SizedBox(height: 12),
              DataSettings(onExport: _export),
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
              const SizedBox(height: 24),
              DeleteAccountSettings(onDelete: _delete),
            ],
          ),
        ),
      ),
    );
  }
}
