import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/connection_state.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';

/// The server's refusal to change or remove something already recorded.
String correctionMessage(
  ApiException error,
) => switch (error.details['reason']) {
  'EXCEEDS_SAVED' => tr(
    'المبلغ أكبر من اللي متحوّش في الهدف.',
    'The amount is more than what the goal holds.',
  ),
  'WITHDRAWN_ALREADY' => tr(
    'جزء من الإيداع ده اتسحب خلاص.',
    'Part of this deposit was already withdrawn.',
  ),
  'ARCHIVED' when error.details['field'] == 'goal' => tr(
    'الهدف ده في الأرشيف. رجّعه الأول.',
    'This goal is archived. Restore it first.',
  ),
  'BELOW_REFUNDED' => tr(
    'المبلغ أقل من اللي اترجع منه.',
    'The amount is lower than what was already refunded.',
  ),
  'NOT_EDITABLE' => tr(
    'السداد ده عليه استرجاع، لازم يفضل على نفس الحساب.',
    'This payment has a refund, so it must keep its account.',
  ),
  'EXCEEDS_HELD' => tr(
    'كده هيبقى فيه بيع أكبر من اللي كان معاك.',
    'A sale would then be larger than what you held.',
  ),
  'HISTORY_CORRECTED' => tr(
    'الكمية أو التكلفة اتعدّلت بإيدك، فالعملية دي مش هتتغير.',
    'The quantity or cost was corrected by hand, so this trade cannot change.',
  ),
  'AFTER_DISTRIBUTION' => tr(
    'في توزيع قبل التاريخ ده. اختار تاريخ أقدم أو صحح التوزيع الأول.',
    'A distribution was recorded before this date. Choose an earlier date or correct the distribution first.',
  ),
  _ => error.message,
};

/// The day [picked] for a record first made at [original]: the same day keeps
/// its exact time, another day keeps the clock time unless that is still ahead.
DateTime movedDate(DateTime original, DateTime picked, DateTime now) {
  if (DateUtils.isSameDay(original, picked)) return original;
  final moved = DateTime(
    picked.year,
    picked.month,
    picked.day,
    original.hour,
    original.minute,
  );
  return moved.isAfter(now) ? now : moved;
}

/// Says why saving will fail while the server cannot be reached.
class OfflineEditNote extends ConsumerWidget {
  const OfflineEditNote({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(connectionProvider).offline) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Text(
        tr(
          'مفيش اتصال دلوقتي. التعديل محتاج نت ومش بيتحفظ للرفع بعدين.',
          'You are offline. Editing needs a connection and is not queued.',
        ),
        style: NasehType.caption.copyWith(
          color: context.tone(NasehColors.warning700),
        ),
      ),
    );
  }
}

/// One small action on a row; [label] names the row it acts on.
class RowAction extends StatelessWidget {
  const RowAction({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
    this.color,
  });

  final LucideIconData icon;
  final String label;
  final VoidCallback? onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: label,
    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
    onPressed: onPressed,
    icon: LucideIcon(
      icon,
      size: 20,
      color: color ?? NasehPalette.of(context).subtle,
    ),
  );
}

/// [child] with its actions beside it, or under it when the text is large.
class RowWithActions extends StatelessWidget {
  const RowWithActions({super.key, required this.child, required this.actions});

  final Widget child;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    if (actions.isEmpty) return child;
    if (MediaQuery.textScalerOf(context).scale(10) <= 13) {
      return Row(
        children: [
          Expanded(child: child),
          ...actions,
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        child,
        Row(mainAxisAlignment: MainAxisAlignment.end, children: actions),
      ],
    );
  }
}
