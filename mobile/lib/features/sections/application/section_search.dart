import '../../../core/format/fold_text.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'app_sections.dart';
import 'section_synonyms.dart';

final _spaces = RegExp(r'\s+');
final _article = RegExp('^(?:وال|بال|ال)(?=..)');

/// Every spelling a word can be found by: as typed, and without its article,
/// so "دهب" and "الدهب" find each other.
Set<String> _forms(String word) => {word, word.replaceFirst(_article, '')};

Iterable<String> _words(String text) =>
    foldText(text).split(_spaces).where((word) => word.isNotEmpty);

/// Whether every word of [query] starts a word of the section's Arabic name,
/// English name or synonyms.
bool matchesSection(AppSection section, String query) {
  final names = [
    section.label,
    englishLabel(section.label),
    ...?sectionSynonyms[section.id],
  ].expand(_words).expand(_forms).toSet();
  return _words(query).every(
    (word) =>
        _forms(word).any((form) => names.any((name) => name.startsWith(form))),
  );
}

/// The groups that still have a section matching [query], in the same order.
List<SectionGroup> searchSections(List<SectionGroup> groups, String query) => [
  for (final group in groups)
    if (group.sections.where((s) => matchesSection(s, query)).toList()
        case final found when found.isNotEmpty)
      SectionGroup(title: group.title, tone: group.tone, sections: found),
];
