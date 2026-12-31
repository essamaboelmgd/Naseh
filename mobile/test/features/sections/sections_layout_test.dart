import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/sections/presentation/section_tiles.dart';

import '../../app_harness.dart';

const _pages = {
  'hub': '/planning',
  'home': '/',
  'settings': '/settings',
  'plan': '/planning/plan',
  'net worth': '/planning/net-worth',
};

void main() {
  for (final english in [false, true]) {
    for (final width in [320.0, 390.0]) {
      for (final scale in [1.0, 1.3, 2.0]) {
        for (final MapEntry(key: name, value: at) in _pages.entries) {
          testWidgets(
            '$name fits $width wide at $scale, ${english ? 'English' : 'Arabic'}',
            (tester) async {
              await pumpRealApp(
                tester,
                at: at,
                english: english,
                size: Size(width, 6000),
                textScale: scale,
              );
              expect(tester.takeException(), isNull);
            },
          );
        }
      }
    }
  }

  testWidgets('tiles are at least 48 high and announce themselves', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await pumpRealApp(tester, at: '/planning', size: const Size(390, 1400));
    for (final tile in tester.widgetList(find.byType(SectionTile))) {
      final size = tester.getSize(find.byWidget(tile));
      expect(size.height, greaterThanOrEqualTo(48));
    }
    expect(
      tester.getSemantics(find.bySemanticsLabel('الدهب')),
      isSemantics(label: 'الدهب', isButton: true, hasTapAction: true),
    );
    expect(
      tester.getSemantics(find.bySemanticsLabel('ثروتك')),
      isSemantics(label: 'ثروتك', isHeader: true),
    );
    semantics.dispose();
  });

  testWidgets('two columns at the normal size, one at the largest', (
    tester,
  ) async {
    double left(String label) => tester.getTopLeft(find.text(label)).dx;
    await pumpRealApp(tester, at: '/planning', size: const Size(390, 1400));
    expect(left('الحسابات'), isNot(left('الميزانيات')));
    final top = tester.getTopLeft(find.text('الحسابات')).dy;
    expect(tester.getTopLeft(find.text('الميزانيات')).dy, closeTo(top, 1));
  });

  testWidgets('one column at the largest text', (tester) async {
    await pumpRealApp(
      tester,
      at: '/planning',
      size: const Size(390, 3000),
      textScale: 2,
    );
    expect(
      tester.getTopLeft(find.text('الميزانيات')).dy,
      greaterThan(tester.getBottomLeft(find.text('الحسابات')).dy),
    );
  });
}
