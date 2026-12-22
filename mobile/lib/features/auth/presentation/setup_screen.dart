import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../accounts/application/account_form.dart';
import '../../finance/application/finance_actions.dart';
import '../application/session_controller.dart';
import 'setup/accounts_step.dart';
import 'setup/password_step.dart';
import 'setup/ready_step.dart';
import 'setup/salary_step.dart';
import 'setup/sms_step.dart';

const currencies = {
  'EGP': 'جنيه مصري',
  'USD': 'دولار أمريكي',
  'SAR': 'ريال سعودي',
  'AED': 'درهم إماراتي',
  'KWD': 'دينار كويتي',
  'EUR': 'يورو',
};

enum _Step { password, profile, salary, accounts, sms, ready }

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
  String? _error;

  @override
  void initState() {
    super.initState();
    _step = ref.read(passwordOfferProvider) ? _Step.password : _Step.profile;
    _name.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _name.dispose();
    for (final controller in _balances.values) {
      controller.dispose();
    }
    super.dispose();
  }

  void _go(_Step step) => setState(() {
    _step = step;
    _error = null;
  });

  void _back() => _go(_Step.values[_step.index - 1]);

  void _toggleAccount(AccountChoice choice) {
    setState(() {
      _choices[choice.key] = choice;
      if (_picked.remove(choice.key)) return;
      _picked.add(choice.key);
      _balances.putIfAbsent(choice.key, TextEditingController.new);
    });
  }

  Future<void> _createAccounts() async {
    if (_accountsCreated || _picked.isEmpty) return _go(_Step.sms);
    final forms = [
      for (final key in _picked)
        AccountForm(
          kind: _choices[key]!.kind,
          institution: _choices[key]!.institution ?? '',
          name: _choices[key]!.name,
          currency: _choices[key]!.currency ?? _currency,
          openingBalance: _balances[key]!.text,
        ),
    ];
    if (forms.any((form) => form.openingPiastres == null)) {
      return setState(() => _error = 'اكتب الرصيد رقم صحيح.');
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final actions = ref.read(financeActionsProvider);
      for (final form in forms) {
        await actions.createAccount(toCreateAccountBody(form));
      }
      _accountsCreated = true;
      if (mounted) _go(_Step.sms);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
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
      await ref
          .read(sessionProvider.notifier)
          .completeOnboarding(
            name: _name.text.trim(),
            currency: _currency,
            salaryDay: _salaryDay,
          );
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
        onCurrency: (value) => setState(() => _currency = value),
        onNext: () => _go(_Step.salary),
      ),
      _Step.salary => SalaryStep(
        salaryDay: _salaryDay,
        onPick: (day) => setState(() => _salaryDay = day),
        onNext: () => _go(_Step.accounts),
        onBack: _back,
      ),
      _Step.accounts => AccountsStep(
        selected: _picked,
        balances: _balances,
        locked: _accountsCreated,
        saving: _saving,
        error: _error,
        onToggle: _toggleAccount,
        onNext: _createAccounts,
        onBack: _back,
      ),
      _Step.sms => SmsStep(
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
      eyebrow: 'خطوة واحدة وخلاص',
      title: 'نتعرّف عليك',
      subtitle:
          'ناصح بيحسب الشهر من يوم مرتبك عشان «تقدر تصرف كام» يطلع مظبوط.',
      action: NasehButton(
        label: 'التالي',
        icon: Lucide.chevronLeft,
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
          decoration: const InputDecoration(counterText: ''),
        ),
        const SizedBox(height: 20),
        const LocalizedFieldLabel('العملة الأساسية'),
        NasehDropdown<String>(
          value: currency,
          items: [
            for (final entry in currencies.entries)
              DropdownMenuItem(value: entry.key, child: Text(entry.value)),
          ],
          onChanged: (value) => onCurrency(value ?? 'EGP'),
        ),
      ],
    );
  }
}
