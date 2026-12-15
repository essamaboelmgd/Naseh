import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../budgets/presentation/budgets_tab.dart';
import '../../debts/presentation/debts_tab.dart';
import '../../recurring/presentation/recurring_tab.dart';

/// The planning hub: budgets, recurring payments and debts, one tab each.
class PlanningScreen extends StatefulWidget {
  const PlanningScreen({super.key, this.initialTab = 0});

  static const recurringTab = 1;
  static const debtsTab = 2;

  /// Which tab to show, so a link can open the debts straight away.
  final int initialTab;

  @override
  State<PlanningScreen> createState() => _PlanningScreenState();
}

class _PlanningScreenState extends State<PlanningScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _controller = TabController(
    length: 3,
    vsync: this,
    initialIndex: widget.initialTab,
  );

  @override
  void didUpdateWidget(PlanningScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab != oldWidget.initialTab) {
      _controller.animateTo(widget.initialTab);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
              child: ListenableBuilder(
                listenable: _controller,
                builder: (context, _) => PageHeader(
                  title: 'الخطة',
                  subtitle: 'حدود صرفك ومدفوعاتك وديونك.',
                  actions: [
                    if (_controller.index == PlanningScreen.debtsTab)
                      NasehIconButton(
                        icon: Lucide.split,
                        tooltip: 'قسّم فاتورة',
                        onPressed: () => context.push('/splits'),
                      ),
                  ],
                ),
              ),
            ),
            TabBar(
              controller: _controller,
              isScrollable: true,
              tabAlignment: TabAlignment.start,
              padding: const EdgeInsets.symmetric(horizontal: 20),
              labelPadding: const EdgeInsets.symmetric(horizontal: 14),
              tabs: const [
                Tab(text: 'الميزانيات'),
                Tab(text: 'المدفوعات المتكررة'),
                Tab(text: 'الديون'),
              ],
            ),
            Expanded(
              child: TabBarView(
                controller: _controller,
                children: const [BudgetsTab(), RecurringTab(), DebtsTab()],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
