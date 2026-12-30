import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_providers.dart';
import '../../record/presentation/record_fields.dart';
import '../../../core/localization/app_language.dart';

/// Optional account movement for an asset purchase or sale in EGP.
class TradeAccountField extends ConsumerWidget {
  const TradeAccountField({
    super.key,
    required this.buying,
    required this.accountId,
    required this.onChanged,
  });

  final bool buying;
  final String? accountId;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final me = ref.watch(meProvider);
    if (me.user.currency != 'EGP') {
      return const NasehText(
        'ربط الحساب متاح لما تكون عملة ملفك الجنيه المصري.',
      );
    }
    final accounts = ref.watch(accountsProvider);
    final data = accounts.value;
    if (data == null) {
      return TextButton(
        onPressed: accounts.hasError
            ? () => ref.invalidate(accountsProvider)
            : null,
        child: Text(
          accounts.hasError
              ? tr('أعد تحميل الحسابات', 'Reload accounts')
              : tr('بنحمّل الحسابات…', 'Loading accounts…'),
        ),
      );
    }
    final choices = [
      for (final account in data.accounts)
        if (account.currency == 'EGP' && !account.archived)
          AccountChoice(
            id: account.id,
            name: account.name,
            currency: account.currency,
            balance: account.balance,
          ),
    ];
    // A recorded trade may name an account that was archived since.
    final linked = accountId;
    if (linked != null && choices.every((choice) => choice.id != linked)) {
      final archived = ref
          .watch(allAccountsProvider)
          .value
          ?.accounts
          .where((account) => account.id == linked)
          .firstOrNull;
      choices.add(
        AccountChoice(
          id: linked,
          name: archived?.name ?? tr('حساب مؤرشف', 'Archived account'),
          currency: 'EGP',
        ),
      );
    }
    return AccountDropdown(
      label: buying
          ? tr('اتدفع من حساب', 'Paid from account')
          : tr('اتقبض على حساب', 'Received in account'),
      choices: [
        const AccountChoice(id: '', name: 'سجّل الأصل بس', currency: 'EGP'),
        ...choices,
      ],
      selectedId: accountId ?? '',
      onChanged: (id) => onChanged(id.isEmpty ? null : id),
      error: null,
    );
  }
}
