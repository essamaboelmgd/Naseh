import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../finance/application/finance_providers.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../settings/application/balance_visibility.dart';
import 'record_fields.dart';

/// Returns the id of the picked account, or null when dismissed.
Future<String?> showAccountPicker(
  BuildContext context, {
  required String title,
  required List<AccountChoice> choices,
  required String selectedId,
}) => showModalBottomSheet<String>(
  context: context,
  useRootNavigator: true,
  showDragHandle: true,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (context) => ListView(
    shrinkWrap: true,
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
    children: [
      NasehText(title, style: NasehType.h3),
      const SizedBox(height: 8),
      for (final choice in choices)
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(storedName(choice.name)),
          subtitle: choice.balance == null
              ? null
              : Consumer(
                  builder: (context, ref, _) => Text(
                    (ref.watch(balanceVisibilityProvider).value ?? true)
                        ? '••••'
                        : formatMoney(
                            choice.balance!,
                            currency: choice.currency,
                          ),
                  ),
                ),
          trailing: choice.id == selectedId
              ? const LucideIcon(Lucide.check, color: NasehColors.brand500)
              : null,
          onTap: () => Navigator.pop(context, choice.id),
        ),
      Consumer(
        builder: (context, ref, _) {
          final methods = ref.watch(paymentMethodsProvider).value ?? const [];
          final eligible = methods
              .where(
                (method) =>
                    choices.any((choice) => choice.id == method.accountId),
              )
              .toList();
          if (eligible.isEmpty) return const SizedBox.shrink();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const NasehText('وسائل الدفع المرتبطة'),
              for (final method in eligible)
                ListTile(
                  title: Text(method.name),
                  subtitle: Text(
                    choices
                        .firstWhere((choice) => choice.id == method.accountId)
                        .name,
                  ),
                  onTap: () => Navigator.pop(context, method.accountId),
                ),
            ],
          );
        },
      ),
    ],
  ),
);
