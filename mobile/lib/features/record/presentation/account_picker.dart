import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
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
  showDragHandle: true,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (context) => ListView(
    shrinkWrap: true,
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
    children: [
      Text(title, style: NasehType.h3),
      const SizedBox(height: 8),
      for (final choice in choices)
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(choice.name),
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
    ],
  ),
);
