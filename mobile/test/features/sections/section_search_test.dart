import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/localization/naseh_localizations.dart';
import 'package:naseh/features/sections/application/app_sections.dart';
import 'package:naseh/features/sections/application/section_search.dart';
import 'package:naseh/features/sections/application/section_synonyms.dart';

final _all = [
  planSection,
  for (final group in [...sectionGroups, searchOnlyGroup]) ...group.sections,
];

List<String> _find(String query) => [
  for (final section in _all)
    if (matchesSection(section, query)) section.id,
];

void main() {
  test('an empty query keeps every group and section', () {
    expect(_find('  '), [for (final section in _all) section.id]);
    expect(searchSections(sectionGroups, ''), hasLength(sectionGroups.length));
  });

  test('finds by Arabic name, with or without its article', () {
    expect(_find('العادات'), ['habits']);
    expect(_find('عادات'), ['habits']);
    expect(_find('اشتراكات'), ['obligations']);
    expect(_find('الم'), containsAll(['budgets', 'tasks', 'daily-review']));
  });

  test('ignores hamza, ta marbuta and case', () {
    expect(_find('الاهداف'), ['goals']);
    expect(_find('العيله'), ['family']);
    expect(_find('GOLD'), ['gold']);
  });

  test('finds by English name in the Arabic app', () {
    expect(_find('habits'), ['habits']);
    expect(_find('net worth'), ['net-worth']);
    expect(_find('split'), ['splits']);
  });

  test('finds by the other words people use', () {
    expect(_find('أسهم'), ['investments']);
    expect(_find('الذهب'), ['gold']);
    expect(_find('قسط'), ['obligations']);
    expect(_find('installments'), ['obligations']);
    expect(_find('رسايل البنك'), ['capture']);
  });

  for (final (word, id) in const [
    ('ميزانية', 'budgets'),
    ('هدف', 'goals'),
    ('قرض', 'debts'),
    ('سلفة', 'debts'),
    ('شهادة', 'investments'),
    ('صندوق', 'investments'),
    ('سهم', 'investments'),
    ('كروت', 'accounts'),
    ('بطاقة', 'accounts'),
    ('card', 'accounts'),
    ('تصدير', 'settings'),
    ('اكسل', 'settings'),
    ('المظهر', 'settings'),
    ('الوضع الليلي', 'settings'),
    ('بصمة', 'settings'),
    ('عملة', 'settings'),
    ('المرتب', 'settings'),
    ('يوم القبض', 'settings'),
    ('إشعارات', 'notifications'),
    ('تنبيهات', 'notifications'),
    ('عمليات', 'transactions'),
  ]) {
    test('«$word» finds $id', () => expect(_find(word), contains(id)));
  }

  test('returns nothing for a word no section has', () {
    expect(_find('كوشري'), isEmpty);
    expect(searchSections(sectionGroups, 'كوشري'), isEmpty);
  });

  test('drops the groups without a match', () {
    final groups = searchSections(sectionGroups, 'دهب');
    expect(groups.single.title, 'ثروتك');
    expect(groups.single.sections.single.id, 'gold');
  });

  test('every section has an English name, a unique id and synonyms', () {
    expect(_all.map((s) => s.id).toSet(), hasLength(_all.length));
    expect(sectionSynonyms.keys.toSet(), _all.map((s) => s.id).toSet());
    for (final section in _all) {
      expect(englishLabel(section.label), isNot(section.label));
    }
  });
}
