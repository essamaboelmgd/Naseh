import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../auth/application/session_controller.dart';
import '../../subscription/presentation/plan_card.dart';
import 'home_shell.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  String _greeting(DateTime now) => now.hour < 12 ? 'صباح الخير' : 'مساء الخير';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(meProvider).user;

    return Scaffold(
      appBar: AppBar(title: const Logo(size: 30)),
      body: RefreshIndicator(
        onRefresh: () => ref.read(sessionProvider.notifier).reload(),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            TabHeader(
              title: '${_greeting(DateTime.now())}، ${user.name ?? ''}',
              subtitle: 'ده ملخص فلوسك.',
            ),
            const _EmptyAccounts(),
            const SizedBox(height: 16),
            const CurrentPlanCard(showDetailsLink: true),
          ],
        ),
      ),
    );
  }
}

class _EmptyAccounts extends StatelessWidget {
  const _EmptyAccounts();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NasehColors.brand50,
                borderRadius: BorderRadius.circular(NasehRadius.md),
              ),
              child: const Icon(
                Icons.account_balance_wallet_outlined,
                color: NasehColors.brand600,
              ),
            ),
            const SizedBox(height: 14),
            const Text('لسه مفيش حسابات', style: NasehTextStyles.h3),
            const SizedBox(height: 6),
            Text(
              'ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(color: NasehColors.ink600),
            ),
          ],
        ),
      ),
    );
  }
}
