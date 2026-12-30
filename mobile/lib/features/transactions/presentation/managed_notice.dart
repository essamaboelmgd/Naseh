import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/routing/open_route.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/data/finance_models.dart';

/// Where a transaction that belongs to something else is undone.
class ManagedNotice extends StatelessWidget {
  const ManagedNotice({super.key, required this.manager, this.debtId});

  final TransactionManager manager;

  /// The debt to open, when the transaction names one.
  final String? debtId;

  @override
  Widget build(BuildContext context) {
    final (text, label, route) = switch (manager) {
      TransactionManager.debt => (
        tr(
          'العملية دي تبع دين، عدّلها من الديون.',
          'This transaction belongs to a debt. Edit it from Debts.',
        ),
        debtId == null
            ? tr('افتح الديون', 'Open debts')
            : tr('افتح الدين', 'Open the debt'),
        debtId == null ? '/debts' : '/debts/$debtId',
      ),
      TransactionManager.recurring => (
        tr(
          'ده دفع التزام. لو عايز تلغيه، تراجع عن الدفع من الالتزامات.',
          'This is a bill payment. Undo the payment from your bills.',
        ),
        tr('افتح الالتزامات', 'Open bills'),
        '/planning/obligations',
      ),
      TransactionManager.split => (
        tr(
          'المصروف ده تبع فاتورة متقسمة. لو عايز تمسحه، امسح القسمة.',
          'This expense is part of a split bill. Delete the split to remove it.',
        ),
        tr('افتح القسمة', 'Open splits'),
        '/splits',
      ),
    };
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: 12,
      children: [
        Text(
          text,
          textAlign: TextAlign.center,
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
        NasehButton(
          label: label,
          variant: NasehButtonVariant.brand,
          icon: Lucide.externalLink,
          // Tab pages are switched to, the others open above this one.
          onPressed: () => openRoute(GoRouter.of(context), route, over: true),
        ),
      ],
    );
  }
}
