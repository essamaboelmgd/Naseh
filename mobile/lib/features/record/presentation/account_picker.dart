import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/fold_text.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../finance/application/finance_providers.dart';
import '../../settings/application/balance_visibility.dart';
import 'record_fields.dart';

/// Returns the id of the picked account, or null when dismissed.
Future<String?> showAccountPicker(
  BuildContext context, {
  required String title,
  required List<AccountChoice> choices,
  required String selectedId,
}) => showSelectSheet<String>(
  context,
  (_) => _AccountSheet(title: title, choices: choices, selectedId: selectedId),
);

class _AccountSheet extends ConsumerStatefulWidget {
  const _AccountSheet({
    required this.title,
    required this.choices,
    required this.selectedId,
  });

  final String title;
  final List<AccountChoice> choices;
  final String selectedId;

  @override
  ConsumerState<_AccountSheet> createState() => _AccountSheetState();
}

class _AccountSheetState extends ConsumerState<_AccountSheet> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final hidden = ref.watch(balanceVisibilityProvider).value ?? true;
    final methods = ref.watch(paymentMethodsProvider).value ?? const [];
    final query = foldText(_query);
    bool matches(String name) => foldText(name).contains(query);
    final accounts = [
      for (final choice in widget.choices)
        if (matches(storedName(choice.name))) choice,
    ];
    final linked = [
      for (final method in methods)
        for (final choice in widget.choices)
          if (choice.id == method.accountId && matches(method.name))
            (method: method, account: choice),
    ];
    return SelectSheet(
      title: widget.title,
      onSearch: widget.choices.length > 8
          ? (value) => setState(() => _query = value)
          : null,
      child: SingleChildScrollView(
        padding: const EdgeInsets.only(bottom: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (accounts.isEmpty && linked.isEmpty) const SelectEmpty(),
            for (final choice in accounts)
              SelectRow(
                selected: choice.id == widget.selectedId,
                onTap: () => Navigator.pop(context, choice.id),
                child: choice.balance == null
                    ? Text(storedName(choice.name))
                    : SelectLines(
                        storedName(choice.name),
                        hidden
                            ? '••••'
                            : formatMoney(
                                choice.balance!,
                                currency: choice.currency,
                              ),
                      ),
              ),
            if (linked.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 12, 24, 4),
                child: NasehText(
                  'وسائل الدفع المرتبطة',
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              for (final (:method, :account) in linked)
                SelectRow(
                  onTap: () => Navigator.pop(context, method.accountId),
                  child: SelectLines(method.name, storedName(account.name)),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
