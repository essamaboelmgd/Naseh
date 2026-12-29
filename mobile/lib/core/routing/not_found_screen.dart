import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../widgets/empty_state.dart';
import '../widgets/naseh_app_bar.dart';
import '../widgets/naseh_button.dart';

/// Where a link to a page this version does not have ends up.
class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const NasehAppBar(title: 'الصفحة مش موجودة'),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        EmptyState(
          icon: Lucide.search,
          title: 'الصفحة دي مش موجودة',
          body: 'ممكن الرابط قديم أو اتغيّر. ارجع للرئيسية وكمّل من هناك.',
          action: NasehButton(
            label: 'ارجع للرئيسية',
            expand: false,
            onPressed: () => context.go('/home'),
          ),
        ),
      ],
    ),
  );
}
