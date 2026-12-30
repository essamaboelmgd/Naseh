final _marks = RegExp('[\u064b-\u0652\u0640]');
final _alefs = RegExp('[\u0623\u0625\u0622]');

/// One spelling for the letters people type interchangeably:
/// "أوراسكوم" finds "اوراسكوم". Alef forms, alef maqsura and ta marbuta.
String foldChar(String char) => _marks.hasMatch(char)
    ? ''
    : char
          .toLowerCase()
          .replaceAll(_alefs, '\u0627')
          .replaceAll('\u0649', '\u064a')
          .replaceAll('\u0629', '\u0647');

String foldText(String text) => text.split('').map(foldChar).join().trim();
