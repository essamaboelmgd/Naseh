import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../budgets/presentation/budgets_tab.dart';
import '../../home/presentation/home_shell.dart';
import '../../recurring/presentation/recurring_tab.dart';

/// The planning hub: budgets on one tab, recurring payments on the other.
class PlanningScreen extends StatelessWidget {
  const PlanningScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(),
        body: const Column(
          children: [
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 20),
              child: TabHeader(
                title: 'التخطيط',
                subtitle: 'حدود صرفك ومدفوعاتك الجاية.',
              ),
            ),
            TabBar(
              labelStyle: NasehTextStyles.bodyStrong,
              unselectedLabelStyle: NasehTextStyles.body,
              labelColor: NasehColors.ink900,
              unselectedLabelColor: NasehColors.ink600,
              indicatorColor: NasehColors.brand500,
              tabs: [
                Tab(text: 'الميزانيات'),
                Tab(text: 'المدفوعات المتكررة'),
              ],
            ),
            Expanded(
              child: TabBarView(children: [BudgetsTab(), RecurringTab()]),
            ),
          ],
        ),
      ),
    );
  }
}
