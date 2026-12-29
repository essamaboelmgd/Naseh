import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/icons/lucide_icon.dart';
import 'package:naseh/core/localization/app_language.dart';
import 'package:naseh/core/widgets/naseh_app_bar.dart';
import 'package:naseh/core/widgets/naseh_button.dart';
import 'package:naseh/core/widgets/naseh_chip.dart';
import 'package:naseh/features/recurring/presentation/recurring_style.dart';

import '../../helpers.dart';

void main() {
  testWidgets('fixed-height controls keep their whole label at double text', (
    tester,
  ) async {
    tester.view
      ..physicalSize = const Size(360, 780)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => MediaQuery(
            data: MediaQuery.of(
              context,
            ).copyWith(textScaler: const TextScaler.linear(2)),
            child: Scaffold(
              appBar: const NasehAppBar(title: 'صندوق الطوارئ'),
              body: Column(
                children: [
                  Row(
                    children: [
                      for (final label in ['ضيف فلوس', 'اشتريت دهب'])
                        Expanded(
                          child: NasehButton(
                            label: label,
                            icon: Lucide.plus,
                            onPressed: () {},
                          ),
                        ),
                    ],
                  ),
                  NasehSegments<int>(
                    options: const {
                      0: 'الكل',
                      1: 'أسهم',
                      2: 'شهادات',
                      3: 'كريبتو',
                      4: 'صناديق',
                    },
                    selected: 0,
                    onSelected: (_) {},
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    expect(tester.takeException(), isNull);
    for (final label in ['ضيف فلوس', 'اشتريت دهب', 'شهادات', 'صندوق الطوارئ']) {
      final paragraph = tester.renderObject<RenderParagraph>(find.text(label));
      expect(paragraph.didExceedMaxLines, isFalse, reason: label);
    }
    final title = tester.getRect(find.text('صندوق الطوارئ'));
    expect(title.height, lessThanOrEqualTo(56));
  });

  test('the seven-day strip uses short English day names', () {
    final wednesday = DateTime(2026, 12, 30);
    expect(shortWeekdayName(wednesday), 'أربع');
    useAppLanguage('en');
    addTearDown(() => useAppLanguage('ar'));
    expect(shortWeekdayName(wednesday), 'Wed');
  });
}
