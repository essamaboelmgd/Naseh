import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';

void main() {
  test('shows whole pounds without piastres, in Western digits', () {
    expect(formatPiastres(59900), '599 ج.م');
    expect(formatPiastres(0), '0 ج.م');
  });

  test('keeps piastres when there are some', () {
    expect(formatPiastres(1050), '10.5 ج.م');
  });

  test('formats Egyptian numbers the way people write them', () {
    expect(formatPhone('+201012345678'), '010 1234 5678');
    expect(formatPhone(null), '');
  });

  test('counts remaining days and never goes negative', () {
    final now = DateTime.utc(2026, 1, 1);
    expect(daysUntil(DateTime.utc(2026, 1, 8), now: now), 7);
    expect(daysUntil(DateTime.utc(2025, 12, 1), now: now), 0);
  });
}
