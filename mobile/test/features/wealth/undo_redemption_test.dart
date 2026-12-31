import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/wealth/presentation/holding_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../wealth_fixtures.dart';

class _Wealth extends FakeWealth {
  bool redeemed = true;

  @override
  Future<HoldingDetail> holdingDetail(String id) async {
    final Json holding = {
      ...holdingJson(
        kind: 'CERTIFICATE',
        name: 'شهادة',
        certificate: certificateJson(status: redeemed ? 'REDEEMED' : 'ACTIVE'),
        closed: redeemed,
      ),
      if (redeemed) 'redemption': {'amount': 4900000, 'principalLoss': 100000},
    };
    return HoldingDetail.fromJson({
      'holding': holding,
      'trades': <Json>[],
      'yields': <Json>[],
    });
  }

  @override
  Future<void> undoRedemption(String id) async => redeemed = false;
}

void main() {
  testWidgets('a redemption is taken back only once it is confirmed', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final fake = _Wealth();
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showHoldingSheet(context, 'holding-1'),
              child: const Text('افتح'),
            ),
          ),
        ),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(fake),
        ],
      ),
    );
    await tester.tap(find.text('افتح'));
    await tester.pumpAndSettle();

    final undo = find.text('ارجع في الاسترداد');
    await tester.scrollUntilVisible(
      undo,
      200,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.pumpAndSettle();
    await tester.tap(undo);
    await tester.pumpAndSettle();
    expect(fake.redeemed, isTrue);

    await tester.tap(find.text('ارجع فيه'));
    await tester.pumpAndSettle();
    expect(fake.redeemed, isFalse);
    expect(undo, findsNothing);
  });
}
