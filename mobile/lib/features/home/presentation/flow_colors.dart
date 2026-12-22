import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';

/// Income is green and spending is red; the dark values keep 4.5:1 on the dark surfaces.
class FlowColors {
  const FlowColors._({required this.income, required this.spending});

  static FlowColors of(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? _dark : _light;

  static const _light = FlowColors._(
    income: NasehColors.brand600,
    spending: NasehColors.danger600,
  );
  static const _dark = FlowColors._(
    income: NasehColors.brand400,
    spending: Color(0xFFFF777D),
  );

  final Color income;
  final Color spending;

  /// Net is green when it is zero or above and red below zero.
  Color net(int piastres) => piastres < 0 ? spending : income;
}

/// An amount with its sign and currency, the number always read left to right.
class FlowMoney extends StatelessWidget {
  const FlowMoney({
    super.key,
    required this.piastres,
    required this.currency,
    required this.style,
    this.signed = false,
  });

  final int piastres;
  final String currency;
  final TextStyle style;
  final bool signed;

  @override
  Widget build(BuildContext context) => FittedBox(
    fit: BoxFit.scaleDown,
    alignment: AlignmentDirectional.centerStart,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 4,
      children: [
        Text(
          signed ? formatSigned(piastres) : formatAmount(piastres),
          textDirection: TextDirection.ltr,
          style: style,
        ),
        Text(currencyLabel(currency), style: style),
      ],
    ),
  );
}
