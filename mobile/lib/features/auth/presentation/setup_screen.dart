import 'dart:async';
import 'dart:convert';

import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/secure_store.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../accounts/application/account_form.dart';
import '../../capture/presentation/bank_sms_scan.dart';
import '../../capture/presentation/sms_auto_record_panel.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../application/session_controller.dart';
import 'setup/accounts_step.dart';
import 'setup/password_step.dart';
import 'setup/ready_step.dart';
import 'setup/salary_step.dart';
import 'setup/sms_step.dart';
import '../../../core/localization/app_language.dart';

const currencies = {
  'EGP': 'جنيه مصري',
  'USD': 'دولار أمريكي',
  'SAR': 'ريال سعودي',
  'AED': 'درهم إماراتي',
  'KWD': 'دينار كويتي',
  'EUR': 'يورو',
};

enum _Step { password, profile, salary, accounts, sms, ready }

bool setupAccountExists(List<Account> accounts, AccountForm form) =>
    accounts.any(
      (account) =>
          !account.archived &&
          account.kind == form.kind &&
          (account.institution ?? '') == form.institution &&
          account.name.trim().toLowerCase() == form.name.trim().toLowerCase() &&
          account.currency == form.currency,
    );

/// First-run setup: an optional password after a code sign-up, who you are, the pay day, the accounts you start with,
/// the message-reading offer, and the confirmation that saves it all.
class SetupScreen extends ConsumerStatefulWidget {
  const SetupScreen({super.key});

  @override
  ConsumerState<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends ConsumerState<SetupScreen> {
  final _name = TextEditingController();
  final _balances = <String, TextEditingController>{};
  final _picked = <String>{};
  final _choices = <String, AccountChoice>{};
  String _currency = 'EGP';
  int? _salaryDay;
  late _Step _step;
  bool _accountsCreated = false;
  bool _saving = false;
  bool _restoring = false;
  Future<void> _draftWrite = Future<void>.value();
  String? _error;

  String get _draftKey {
    final session = ref.read(sessionProvider).value;
    final userId = session is SignedIn ? session.me.user.id : 'unknown';
    return 'naseh.setup.$userId';
  }

  @override
  void initState() {
    super.initState();
    _step = ref.read(passwordOfferProvider) ? _Step.password : _Step.profile;
    _name.addListener(() => setState(() {}));
    _name.addListener(_saveDraft);
    unawaited(_restoreDraft());
  }

  Future<void> _restoreDraft() async {
    try {
      final raw = await ref.read(secureStoreProvider).read(_draftKey);
      if (raw == null || !mounted) return;
      final draft = jsonDecode(raw) as Map<String, dynamic>;
      _restoring = true;
      setState(() {
        _name.text = draft['name'] as String? ?? '';
        _currency = draft['currency'] as String? ?? 'EGP';
        _salaryDay = draft['salaryDay'] as int?;
        _picked.addAll(
          (draft['picked'] as List<dynamic>? ?? []).whereType<String>(),
        );
        for (final entry
            in (draft['balances'] as Map<String, dynamic>? ?? {}).entries) {
          _balances[entry.key] = TextEditingController(
            text: entry.value as String,
          );
          _balances[entry.key]!.addListener(_saveDraft);
        }
        final index = draft['step'] as int? ?? _step.index;
        _step = _Step.values[index.clamp(0, _Step.values.length - 1)];
      });
    } on Object {
      return;
    } finally {
      _restoring = false;
    }
  }

  void _saveDraft() {
    if (!mounted || _restoring) return;
    final store = ref.read(secureStoreProvider);
    final key = _draftKey;
    final value = jsonEncode({
      'step': _step.index,
      'name': _name.text,
      'currency': _currency,
      'salaryDay': _salaryDay,
      'picked': _picked.toList(),
      'balances': {
        for (final entry in _balances.entries) entry.key: entry.value.text,
      },
    });
    _draftWrite = _draftWrite
        .then((_) => store.write(key, value))
        .catchError((Object _) {});
  }

  @override
  void dispose() {
    _name.dispose();
    for (final controller in _balances.values) {
      controller.dispose();
    }
    super.dispose();
  }

  void _go(_Step step) {
    setState(() {
      _step = step;
      _error = null;
    });
    _saveDraft();
  }

  void _back() => _go(_Step.values[_step.index - 1]);

  void _toggleAccount(AccountChoice choice) {
    setState(() {
      _choices[choice.key] = choice;
      if (_picked.remove(choice.key)) return;
      _picked.add(choice.key);
      _balances.putIfAbsent(choice.key, TextEditingController.new);
      _balances[choice.key]!.addListener(_saveDraft);
    });
    _saveDraft();
  }

  Future<void> _createAccounts() async {
    if (_accountsCreated || _picked.isEmpty) return _go(_Step.sms);
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final available = choicesFor(await ref.read(institutionsProvider.future));
      final forms = [
        for (final key in _picked)
          if (_choices[key] ??
                  available.where((choice) => choice.key == key).firstOrNull
              case final AccountChoice choice)
            AccountForm(
              kind: choice.kind,
              institution: choice.institution ?? '',
              name: storedName(choice.name),
              currency: choice.currency ?? _currency,
              openingBalance: _balances[key]?.text ?? '',
            ),
      ];
      if (forms.any((form) => form.openingPiastres == null)) {
        setState(
          () => _error = tr(
            'اكتب الرصيد رقم صحيح.',
            'Enter a whole number for the balance.',
          ),
        );
        return;
      }
      final actions = ref.read(financeActionsProvider);
      final existing = (await ref.read(
        allAccountsProvider.future,
      )).accounts.toList();
      for (final form in forms) {
        if (setupAccountExists(existing, form)) continue;
        existing.add(await actions.createAccount(toCreateAccountBody(form)));
      }
      _accountsCreated = true;
      if (mounted) _go(_Step.sms);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } on Object {
      if (mounted) {
        setState(
          () => _error = tr(
            'حصلت مشكلة. جرّب تاني.',
            'Something went wrong. Try again.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _finish() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final store = ref.read(secureStoreProvider);
      final draftKey = _draftKey;
      await ref
          .read(sessionProvider.notifier)
          .completeOnboarding(
            name: _name.text.trim(),
            currency: _currency,
            salaryDay: _salaryDay,
          );
      try {
        await _draftWrite;
        await store.delete(draftKey);
      } on Object {
        // Onboarding succeeded even if local draft cleanup is unavailable.
      }
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return switch (_step) {
      _Step.password => PasswordStep(onDone: () => _go(_Step.profile)),
      _Step.profile => _ProfileStep(
        name: _name,
        currency: _currency,
        onCurrency: (value) {
          setState(() => _currency = value);
          _saveDraft();
        },
        onNext: () => _go(_Step.salary),
      ),
      _Step.salary => SalaryStep(
        salaryDay: _salaryDay,
        onPick: (day) {
          setState(() => _salaryDay = day);
          _saveDraft();
        },
        onNext: () => _go(_Step.accounts),
        onBack: _back,
      ),
      _Step.accounts => AccountsStep(
        selected: _picked,
        balances: _balances,
        currency: _currency,
        locked: _accountsCreated,
        saving: _saving,
        error: _error,
        onToggle: _toggleAccount,
        onNext: _createAccounts,
        onBack: _back,
      ),
      _Step.sms => SmsStep(
        autoRecord: bankSmsScanAvailable ? const SmsAutoRecordPanel() : null,
        onAllow: () => _go(_Step.ready),
        onSkip: () => _go(_Step.ready),
        onBack: _back,
      ),
      _Step.ready => ReadyStep(saving: _saving, error: _error, onDone: _finish),
    };
  }
}

class _ProfileStep extends StatelessWidget {
  const _ProfileStep({
    required this.name,
    required this.currency,
    required this.onCurrency,
    required this.onNext,
  });

  final TextEditingController name;
  final String currency;
  final ValueChanged<String> onCurrency;
  final VoidCallback onNext;

  @override
  Widget build(BuildContext context) {
    return FormPage(
      showBack: false,
      eyebrow: 'قبل ما نبدأ',
      title: 'نتعرّف عليك',
      subtitle:
          'ناصح بيحسب الشهر من يوم مرتبك عشان «تقدر تصرف كام» يطلع مظبوط.',
      action: NasehButton(
        label: 'التالي',
        icon: forwardChevron(context),
        onPressed: name.text.trim().isEmpty ? null : onNext,
      ),
      children: [
        const LocalizedFieldLabel('اسمك'),
        TextField(
          key: const Key('name-field'),
          controller: name,
          textInputAction: TextInputAction.next,
          textCapitalization: TextCapitalization.words,
          maxLength: 60,
          decoration: pageFieldDecoration(context).copyWith(counterText: ''),
        ),
        const SizedBox(height: 20),
        const LocalizedFieldLabel('العملة الأساسية'),
        NasehSelectField<String>(
          key: ValueKey(currency),
          initialValue: currency,
          title: 'العملة الأساسية',
          decoration: pageFieldDecoration(context),
          items: [
            for (final MapEntry(:key, :value) in currencies.entries)
              DropdownMenuItem(value: key, child: NasehText(value)),
          ],
          onChanged: (value) => onCurrency(value ?? 'EGP'),
        ),
      ],
    );
  }
}
