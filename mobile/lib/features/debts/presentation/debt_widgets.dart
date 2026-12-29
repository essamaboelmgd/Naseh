import '../../../core/theme/naseh_palette.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_style.dart';
import '../../../core/localization/app_language.dart';

/// One debt in a list: what it is for, when it is due and what is left.
class DebtTile extends StatelessWidget {
  const DebtTile({
    super.key,
    required this.debt,
    this.selecting = false,
    this.selected = false,
    this.onToggle,
    this.onLongPress,
  });

  final Debt debt;

  /// While true a tap toggles the selection instead of opening the debt.
  final bool selecting;
  final bool selected;
  final VoidCallback? onToggle;
  final VoidCallback? onLongPress;

  @override
  Widget build(BuildContext context) {
    final shown = debt.isSettled ? debt.amount : debt.remaining;
    return InkWell(
      onTap: selecting ? onToggle : () => context.push('/debts/${debt.id}'),
      onLongPress: onLongPress,
      borderRadius: BorderRadius.circular(NasehRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
        child: Row(
          children: [
            if (selecting) ...[
              Checkbox(value: selected, onChanged: (_) => onToggle?.call()),
              const SizedBox(width: 4),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    debt.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehTextStyles.bodyStrong,
                  ),
                  Text(
                    debtDueText(debt),
                    style: NasehTextStyles.caption.copyWith(
                      color: debt.status == DebtStatus.overdue
                          ? context.tone(NasehColors.danger500)
                          : NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                MoneyText(
                  shown,
                  currency: debt.currency,
                  color: debt.isSettled
                      ? NasehPalette.of(context).subtle
                      : debtDirectionColor(debt.direction),
                ),
                if (debt.status == DebtStatus.partial)
                  Text(
                    tr(
                      'من ${formatAmount(debt.amount)}',
                      'of ${formatAmount(debt.amount)}',
                    ),
                    style: NasehTextStyles.micro.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// A coloured pill for a debt's status.
class DebtStatusPill extends StatelessWidget {
  const DebtStatusPill({super.key, required this.status});

  final DebtStatus status;

  @override
  Widget build(BuildContext context) {
    final color = context.tone(debtStatusColor(status));
    return StatusPill(
      label: debtStatusLabels[status]!,
      color: color,
      background: color.withValues(alpha: 0.12),
    );
  }
}

/// A line of small grey text with a label, used under headers.
class QuietText extends StatelessWidget {
  const QuietText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: NasehTextStyles.caption.copyWith(
      color: NasehPalette.of(context).muted,
    ),
  );
}

/// Label and value on one row, for the facts under a header.
class FactRow extends StatelessWidget {
  const FactRow({super.key, required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          QuietText(label),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: NasehTextStyles.bodyStrong,
            ),
          ),
        ],
      ),
    );
  }
}

final _lineDay = DateFormat('d MMM', 'ar_EG');

/// One line of an account statement: what happened, the change and the balance after it.
class StatementRow extends StatelessWidget {
  const StatementRow({super.key, required this.entry, required this.currency});

  final StatementEntry entry;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final isDebt = entry.kind == StatementKind.debt;
    final raises = statementRaisesBalance(entry);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        spacing: 12,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: isDebt
                  ? NasehPalette.of(context).soft
                  : context.tone(NasehColors.brand50),
              borderRadius: BorderRadius.circular(NasehRadius.sm),
            ),
            child: LucideIcon(
              isDebt ? Lucide.arrowUp : Lucide.arrowDown,
              size: 20,
              color: isDebt
                  ? NasehPalette.of(context).muted
                  : context.tone(NasehColors.brand600),
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 1,
              children: [
                Text(statementEntryLabel(entry), style: NasehType.bodyStrong),
                Text(
                  _lineDay.format(entry.date.toLocal()),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: 1,
            children: [
              MoneyText(
                raises ? entry.amount : -entry.amount,
                currency: currency,
                signed: true,
                color: isDebt
                    ? NasehPalette.of(context).ink
                    : context.tone(NasehColors.brand600),
              ),
              Text(
                tr(
                  'الرصيد ${formatAmount(entry.runningBalance)}',
                  'Balance ${formatAmount(entry.runningBalance)}',
                ),
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
