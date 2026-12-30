import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../settings/presentation/private_balance.dart';
import '../../../core/localization/app_language.dart';

/// The user's accounts as cards that scroll sideways to the screen's edge.
class HomeAccounts extends StatelessWidget {
  const HomeAccounts({super.key, required this.accounts});

  final List<Account> accounts;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 18,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: SectionHeader(
            title: 'حساباتك',
            action: 'عرض الكل',
            onTap: () => context.push('/accounts'),
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                for (final account in accounts) _AccountTile(account: account),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _AccountTile extends StatelessWidget {
  const _AccountTile({required this.account});

  final Account account;

  String get _detail {
    final last4 = account.last4;
    if (last4 != null) return maskedNumber(last4);
    return account.kind == AccountKind.cash
        ? tr('في المحفظة', 'In your wallet')
        : accountKindLabels[account.kind]!;
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 160,
      child: NasehCard(
        padding: const EdgeInsets.all(14),
        onTap: () => context.push('/accounts/${account.id}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 6,
          children: [
            IconBadge(
              icon: accountKindIcon(account.kind),
              tone: accountKindTones[account.kind]!,
            ),
            Text(
              account.name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: NasehType.bodyStrong,
            ),
            Text(
              _detail,
              // Keeps the stars before the digits, as on a card.
              textDirection: account.last4 == null ? null : TextDirection.ltr,
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: PrivateBalance(
                balance: account.balance,
                style: NasehType.numberM,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
