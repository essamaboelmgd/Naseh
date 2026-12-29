import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/digit_formatters.dart';

void main() {
  Future<String> type(WidgetTester tester, String text, int length) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Material(
          child: TextField(
            controller: controller,
            inputFormatters: digitFormatters(length),
          ),
        ),
      ),
    );
    await tester.enterText(find.byType(TextField), text);
    return controller.text;
  }

  testWidgets('accepts a phone number typed with Arabic digits', (
    tester,
  ) async {
    expect(await type(tester, '٠١٠١٢٣٤٥٦٧٨', 11), '01012345678');
  });

  test('keeps the caret where a digit was typed in the middle', () {
    const typed = TextEditingValue(
      text: '010٥1234',
      selection: TextSelection.collapsed(offset: 4),
    );
    final result = const WesternDigitsFormatter().formatEditUpdate(
      TextEditingValue.empty,
      typed,
    );
    expect(result.text, '01051234');
    expect(result.selection.baseOffset, 4);
  });

  testWidgets('drops spaces and letters and stops at the length', (
    tester,
  ) async {
    expect(await type(tester, '۱۲۳ 45a678', 6), '123456');
  });
}
