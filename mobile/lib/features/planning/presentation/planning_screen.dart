import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/tokens.g.dart';
import '../../budgets/presentation/budgets_tab.dart';
import '../../debts/presentation/debts_tab.dart';
import '../../home/presentation/home_shell.dart';
import '../../recurring/presentation/recurring_tab.dart';

/// The planning hub: budgets, recurring payments and debts, one tab each.
class PlanningScreen extends StatefulWidget {
  const PlanningScreen({super.key, this.initialTab = 0});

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
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(kToolbarHeight),
        child: ListenableBuilder(
          listenable: _controller,
          builder: (context, _) => AppBar(
            actions: [
              if (_controller.index == PlanningScreen.debtsTab)
                TextButton.icon(
                  onPressed: () => context.push('/splits'),
                  icon: const Icon(Icons.call_split, size: 20),
                  label: const Text('قسّم فاتورة'),
                ),
            ],
          ),
        ),
      ),
      body: Column(
        children: [
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: TabHeader(
              title: 'التخطيط',
              subtitle: 'حدود صرفك ومدفوعاتك وديونك.',
            ),
          ),
          TabBar(
            controller: _controller,
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            labelStyle: NasehTextStyles.bodyStrong,
            unselectedLabelStyle: NasehTextStyles.body,
            labelColor: NasehColors.ink900,
            unselectedLabelColor: NasehColors.ink600,
            indicatorColor: NasehColors.brand500,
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
    );
  }
}
