import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/application/finance_actions.dart';
import 'package:naseh/features/finance/application/finance_providers.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

class _CountingRepository implements FinanceRepository {
  int accountLoads = 0;

  @override
  Future<Dashboard> dashboard() => Future.error(StateError('not needed'));

  @override
  Future<AccountList> accounts({bool includeArchived = false}) {
    accountLoads++;
    return Future.error(StateError('no connection'));
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('every change reloads the accounts together with the home', () async {
    final repository = _CountingRepository();
    final container = ProviderContainer(
      overrides: [financeRepositoryProvider.overrideWithValue(repository)],
    );
    addTearDown(container.dispose);
    container.listen(dashboardProvider, (_, _) {}, onError: (_, _) {});
    await pumpEventQueue();
    expect(repository.accountLoads, 1);

    container.read(financeActionsProvider).refreshFinance();
    await pumpEventQueue();

    expect(repository.accountLoads, 2);
  });
}
