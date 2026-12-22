import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../finance/application/finance_providers.dart' show noRetry;
import '../../finance/data/investment_type_models.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/data/wealth_repository.dart';

/// The active catalogue entries a new holding can be added from.
final investmentTypesProvider =
    FutureProvider.autoDispose<List<InvestmentType>>(
      (ref) async => [
        for (final type
            in await ref.watch(wealthRepositoryProvider).investmentTypes())
          if (type.active) type,
      ],
      retry: noRetry,
    );

/// The order the add flow lists kinds in, investments first.
const investmentKindOrder = [
  HoldingKind.gold,
  HoldingKind.stock,
  HoldingKind.fund,
  HoldingKind.certificate,
  HoldingKind.yieldProduct,
  HoldingKind.crypto,
  HoldingKind.realEstate,
  HoldingKind.other,
];

/// [types] split by kind in [investmentKindOrder]; a kind with no types still
/// gets an empty entry so it can be added without one.
List<(HoldingKind, List<InvestmentType>)> groupInvestmentTypes(
  List<InvestmentType> types,
) => [
  for (final kind in investmentKindOrder)
    (
      kind,
      [
        for (final type in types)
          if (type.kind == kind) type,
      ],
    ),
];
