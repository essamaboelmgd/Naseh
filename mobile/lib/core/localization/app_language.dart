import 'package:intl/intl.dart' show DateFormat, Intl;

const _arabic = 'ar_EG';

/// Whether the app is shown in English. The app sets it with [useAppLanguage].
bool get inEnglish => Intl.defaultLocale == 'en';

void useAppLanguage(String languageCode) =>
    Intl.defaultLocale = languageCode == 'en' ? 'en' : _arabic;

/// For text built outside a widget or around a value, where the dictionary
/// behind `NasehText` cannot match the sentence.
String tr(String arabic, String english) => inEnglish ? english : arabic;

/// A date in the app's language.
String formatPattern(String pattern, DateTime date) =>
    DateFormat(pattern, inEnglish ? 'en' : _arabic).format(date);
