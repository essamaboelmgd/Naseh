import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

final _literal = RegExp(
  r"'((?:[^'\\\n]|\\.)*[\u0600-\u06FF](?:[^'\\\n]|\\.)*)'",
);
final _key = RegExp(r"^\s*'((?:[^'\\\n]|\\.)*)'\s*:", multiLine: true);
final _call = RegExp(r'\btr\(');

/// Files whose remaining Arabic is not interface text, or picks its language
/// itself: separators, patterns, saved names, search words and an `english ? … : …` choice.
const _allowed = {
  'core/format/money.dart',
  'features/debts/application/debt_form.dart',
  'features/offline/presentation/outbox_text.dart',
  'features/organizer/data/organizer_repository.dart',
  'features/plan/presentation/share_editor.dart',
  'features/sections/application/section_search.dart',
  'features/sections/application/section_synonyms.dart',
  'features/settings/presentation/delete_account_dialog.dart',
  'features/settings/presentation/settings_screen.dart',
  'features/splits/application/split_form.dart',
  'features/splits/presentation/split_detail_parts.dart',
};

String _blank(String source, int from, int to) => source.replaceRange(
  from,
  to,
  source.substring(from, to).replaceAll(RegExp(r'[^\n]'), ' '),
);

int _callEnd(String source, int open) {
  var depth = 0;
  var quoted = false;
  for (var i = open; i < source.length; i++) {
    final char = source[i];
    if (char == r'\') {
      i++;
    } else if (char == "'") {
      quoted = !quoted;
    } else if (!quoted && char == '(') {
      depth++;
    } else if (!quoted && char == ')' && --depth == 0) {
      return i + 1;
    }
  }
  return source.length;
}

void main() {
  test('every Arabic text in the app has an English one', () {
    final files = Directory('lib')
        .listSync(recursive: true)
        .whereType<File>()
        .where((file) => file.path.endsWith('.dart'));
    final keys = <String>{};
    final sources = <String, String>{};
    for (final file in files) {
      final path = file.path.replaceAll(r'\', '/').substring('lib/'.length);
      final source = file.readAsStringSync();
      if (path.startsWith('core/localization/')) {
        keys.addAll(_key.allMatches(source).map((match) => match[1]!));
      } else if (!_allowed.contains(path)) {
        sources[path] = source;
      }
    }

    final missing = <String>[];
    sources.forEach((path, original) {
      var source = original;
      for (final comment in RegExp(r'//[^\n]*').allMatches(original)) {
        source = _blank(source, comment.start, comment.end);
      }
      for (final call in _call.allMatches(source).toList()) {
        source = _blank(source, call.start, _callEnd(source, call.end - 1));
      }
      for (final match in _literal.allMatches(source)) {
        if (!keys.contains(match[1])) missing.add('$path: ${match[1]}');
      }
    });
    expect(missing, isEmpty);
  });
}
