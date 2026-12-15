import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';

/// The account a settlement moves money through; empty means none.
class SettleChoice {
  const SettleChoice(this.accountId);

  final String accountId;

  /// Null when the user kept the money out of every account.
  String? get accountOrNull => accountId.isEmpty ? null : accountId;
}

const _noAccount = AccountChoice(id: '', name: 'من غير حساب', currency: '');

/// Asks which account a settlement goes through. Null when dismissed.
Future<SettleChoice?> showSettleSheet(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String accountLabel = 'الحساب',
}) => showModalBottomSheet<SettleChoice>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) => SettleSheet(
    title: title,
    message: message,
    confirmLabel: confirmLabel,
    accountLabel: accountLabel,
  ),
);

class SettleSheet extends ConsumerStatefulWidget {
  const SettleSheet({
    super.key,
    required this.title,
    required this.message,
    required this.confirmLabel,
    required this.accountLabel,
  });

  final String title;
  final String message;
  final String confirmLabel;
  final String accountLabel;

  @override
  ConsumerState<SettleSheet> createState() => _SettleSheetState();
}

class _SettleSheetState extends ConsumerState<SettleSheet> {
  String _accountId = '';

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider);
    final loaded = accounts.value;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.title, style: NasehTextStyles.h2),
            const SizedBox(height: 6),
            Text(
              widget.message,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
            const SizedBox(height: 20),
            if (loaded == null)
              AsyncBody(
                error: accounts.hasError ? errorMessage(accounts.error!) : null,
                onRetry: () => ref.invalidate(accountsProvider),
              )
            else ...[
              AccountDropdown(
                label: widget.accountLabel,
                hint: _noAccount.name,
                selectedId: _accountId,
                error: null,
                choices: [
                  _noAccount,
                  for (final account in loaded.accounts)
                    AccountChoice(
                      id: account.id,
                      name: account.name,
                      currency: account.currency,
                    ),
                ],
                onChanged: (id) => setState(() => _accountId = id),
              ),
              const SizedBox(height: 20),
              NasehButton(
                label: widget.confirmLabel,
                variant: NasehButtonVariant.brand,
                onPressed: () =>
                    Navigator.pop(context, SettleChoice(_accountId)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
