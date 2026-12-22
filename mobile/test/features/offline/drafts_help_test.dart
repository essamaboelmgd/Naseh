import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';
import 'package:naseh/features/offline/presentation/drafts_screen.dart';

import '../../helpers.dart';

class _Session extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());
}

void main() {
  testWidgets('an empty drafts page explains what drafts are', (tester) async {
    usePhoneScreen(tester);
    final secure = MemorySecureStore();
    await tester.pumpWidget(
      testApp(
        const DraftsScreen(),
        overrides: [
          secureStoreProvider.overrideWithValue(secure),
          transactionDraftStoreProvider.overrideWithValue(
            TransactionDraftStore(secure),
          ),
          sessionProvider.overrideWith(_Session.new),
          meProvider.overrideWithValue(testMe()),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('يعني إيه مسودة؟'), findsOneWidget);
    expect(find.text('مفيش مسودات محفوظة'), findsOneWidget);
    expect(find.textContaining('أوفلاين'), findsWidgets);
  });
}
