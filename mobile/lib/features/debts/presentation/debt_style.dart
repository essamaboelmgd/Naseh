import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../recurring/application/due_label.dart';

const debtStatusLabels = {
  DebtStatus.open: 'مفتوح',
  DebtStatus.partial: 'اتدفع جزء',
  DebtStatus.settled: 'اتسدد',
  DebtStatus.overdue: 'متأخر',
};

/// Money owed to the user reads green, money the user owes reads red.
Color debtDirectionColor(DebtDirection direction) => switch (direction) {
  DebtDirection.lent => NasehColors.brand600,
  DebtDirection.borrowed => NasehColors.danger500,
};

Color debtStatusColor(DebtStatus status) => switch (status) {
  DebtStatus.open => NasehColors.ink600,
  DebtStatus.partial => NasehColors.info500,
  DebtStatus.settled => NasehColors.brand600,
  DebtStatus.overdue => NasehColors.danger500,
};

/// "اتسدد", "من غير ميعاد", "بعد 3 أيام" or "متأخر يومين".
String debtDueText(Debt debt) {
  if (debt.isSettled) return debtStatusLabels[DebtStatus.settled]!;
  final days = debt.daysUntilDue;
  return days == null ? 'من غير ميعاد' : dueLabel(days);
}

/// What the person owes the user, or what the user owes them, in words.
String debtDirectionPhrase(DebtDirection direction) => switch (direction) {
  DebtDirection.lent => 'ليك عنده',
  DebtDirection.borrowed => 'عليك ليه',
};

String statementEntryLabel(StatementEntry entry) =>
    switch ((entry.kind, entry.direction)) {
      (StatementKind.debt, DebtDirection.lent) => 'سلّفته',
      (StatementKind.debt, DebtDirection.borrowed) => 'استلفت منه',
      (StatementKind.payment, DebtDirection.lent) => 'رجّع',
      (StatementKind.payment, DebtDirection.borrowed) => 'سدّدت',
    };

const _avatarTones = ['green', 'blue', 'orange', 'violet', 'teal', 'pink'];

/// A round badge with the first letter of a name.
class PersonAvatar extends StatelessWidget {
  const PersonAvatar({super.key, required this.name, this.size = 44});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final letter = name.trim().isEmpty
        ? '؟'
        : String.fromCharCode(name.trim().runes.first);
    final colors = toneColors(
      _avatarTones[name.runes.fold(0, (sum, r) => sum + r) %
          _avatarTones.length],
    );
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: colors.background,
        shape: BoxShape.circle,
      ),
      child: Text(
        letter,
        style: NasehTextStyles.h3.copyWith(
          color: colors.foreground,
          fontSize: math.max(12, size * 0.4),
        ),
      ),
    );
  }
}

/// "3 ديون" style counts.
String debtCount(int count) => switch (count) {
  1 => 'دين واحد',
  2 => 'دينين',
  <= 10 => '${formatCount(count)} ديون',
  _ => '${formatCount(count)} دين',
};
