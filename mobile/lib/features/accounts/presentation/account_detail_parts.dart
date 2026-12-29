import '../../../core/localization/naseh_localizations.dart';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/application/record_form.dart';
import '../../record/presentation/record_sheet.dart';
import '../../settings/application/balance_visibility.dart';
import '../../settings/presentation/private_balance.dart';
import 'account_card.dart';
import 'adjust_balance_dialog.dart';
import '../../../core/localization/app_language.dart';

/// The dark card with the balance and how it moved.
class BalanceCard extends ConsumerWidget {
  const BalanceCard({super.key, required this.detail});

  final AccountDetail detail;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final account = detail.account;
    final history = detail.history;
    final last4 = account.last4;
    final (icon, tone) = accountBadge(account);
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).onDeep,
    );

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: NasehPalette.of(context).deep,
        borderRadius: BorderRadius.circular(NasehShape.dialog),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            spacing: 12,
            children: [
              IconBadge(icon: icon, tone: tone),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      // "حساب المرتب", unless the name already says so.
                      account.name.startsWith('حساب')
                          ? account.name
                          : tr(
                              'حساب ${account.name}',
                              'Account ${account.name}',
                            ),
                      style: NasehType.bodyStrong.copyWith(color: Colors.white),
                    ),
                    Text(
                      last4 == null
                          ? accountKindLabels[account.kind]!
                          : maskedNumber(last4),
                      textDirection: last4 == null ? null : TextDirection.ltr,
                      style: muted,
                    ),
                  ],
                ),
              ),
              if (account.archived) NasehText('مؤرشف', style: muted),
            ],
          ),
          const SizedBox(height: 10),
          NasehText('الرصيد', style: muted),
          const SizedBox(height: 8),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              spacing: 8,
              children: [
                PrivateBalance(
                  balance: account.balance,
                  style: NasehType.display.copyWith(color: Colors.white),
                ),
                Text(
                  currencyLabel(account.currency),
                  style: NasehType.captionMedium.copyWith(color: Colors.white),
                ),
              ],
            ),
          ),
          const SizedBox(height: 2),
          if (history.length > 1 &&
              ref.watch(balanceVisibilityProvider).value == false)
            LineChart(
              values: [for (final point in history) point.balance],
              color: NasehColors.brand400,
              hole: NasehPalette.of(context).deep,
              fromZero: false,
              height: 60,
              semanticLabel: nasehTranslate(context, 'الرصيد آخر 30 يوم'),
            ),
        ],
      ),
    );
  }
}

/// Record, transfer and correct the balance, one tap from the account.
class AccountShortcuts extends StatelessWidget {
  const AccountShortcuts({super.key, required this.account});

  final Account account;

  @override
  Widget build(BuildContext context) {
    final shortcuts = [
      if (!account.archived) ...[
        (
          Lucide.plus,
          'سجّل',
          () => showRecordSheet(context, accountId: account.id),
        ),
        (
          Lucide.swap,
          'تحويل',
          () => showRecordSheet(
            context,
            accountId: account.id,
            type: RecordType.transfer,
          ),
        ),
      ],
      (
        Lucide.edit,
        'تعديل الرصيد',
        () => showAdjustBalanceDialog(context, account),
      ),
    ];
    return Row(
      spacing: 10,
      children: [
        for (final (icon, label, onTap) in shortcuts)
          Expanded(
            child: NasehCard(
              radius: NasehShape.tile,
              padding: const EdgeInsets.symmetric(vertical: 12),
              onTap: onTap,
              child: SizedBox(
                width: double.infinity,
                child: Column(
                  spacing: 6,
                  children: [
                    LucideIcon(icon),
                    NasehText(label, style: NasehType.captionMedium),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}

enum AccountAction { edit, archive, delete, record, transfer, adjust }

Future<AccountAction?> showAccountMenu(
  BuildContext context,
  Account account, {
  required bool busy,
  bool withShortcuts = false,
}) => showModalBottomSheet<AccountAction>(
  context: context,
  showDragHandle: true,
  useRootNavigator: true,
  builder: (context) {
    Widget item(
      AccountAction action,
      LucideIconData icon,
      String label, {
      Color? color,
    }) => ListTile(
      enabled: action != AccountAction.archive && action != AccountAction.delete
          ? true
          : !busy,
      leading: LucideIcon(icon, color: color ?? NasehPalette.of(context).ink),
      title: NasehText(
        label,
        style: NasehType.bodyStrong.copyWith(
          color: color ?? NasehPalette.of(context).ink,
        ),
      ),
      onTap: () => Navigator.pop(context, action),
    );

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (withShortcuts) ...[
              if (!account.archived) ...[
                item(AccountAction.record, Lucide.plus, 'سجّل'),
                item(AccountAction.transfer, Lucide.swap, 'تحويل'),
              ],
              item(AccountAction.adjust, Lucide.edit, 'تعديل الرصيد'),
            ],
            item(AccountAction.edit, Lucide.edit, 'تعديل البيانات'),
            item(
              AccountAction.archive,
              account.archived ? Lucide.archiveRestore : Lucide.archive,
              account.archived
                  ? tr('رجّعه من الأرشيف', 'Restore from archive')
                  : tr('أرشف الحساب', 'Archive account'),
            ),
            item(
              AccountAction.delete,
              Lucide.trash,
              'امسح الحساب',
              color: context.tone(NasehColors.danger500),
            ),
          ],
        ),
      ),
    );
  },
);
