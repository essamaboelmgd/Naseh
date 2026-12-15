import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/goals/presentation/goal_style.dart';

void main() {
  test('goalCount follows Arabic number rules', () {
    expect(goalCount(1), 'هدف واحد');
    expect(goalCount(2), 'هدفين');
    expect(goalCount(3), '3 أهداف');
    expect(goalCount(10), '10 أهداف');
    expect(goalCount(11), '11 هدف');
  });
}
