import '../../../core/format/fold_text.dart';
import '../../finance/data/wealth_models.dart';
import 'holding_form.dart';

int _rank(PriceQuote quote, String query) {
  final symbol = foldText(quote.symbol);
  final name = foldText(quote.name ?? '');
  if (symbol == query) return 0;
  if (symbol.startsWith(query)) return 1;
  if (name.startsWith(query)) return 2;
  if (name.contains(query)) return 3;
  return symbol.contains(query) ? 4 : -1;
}

/// Every share by name when nothing is typed, otherwise the ones matching by
/// symbol or name, closest first.
List<PriceQuote> searchQuotes(List<PriceQuote> quotes, String typed) {
  final query = foldText(typed);
  if (query.isEmpty) {
    final named = [
      for (final quote in quotes)
        (name: foldText(quote.name ?? quote.symbol), quote: quote),
    ]..sort((a, b) => a.name.compareTo(b.name));
    return [for (final entry in named) entry.quote];
  }
  final ranked =
      [
        for (final quote in quotes)
          if (_rank(quote, query) case final rank when rank >= 0)
            (rank: rank, quote: quote),
      ]..sort((a, b) {
        final byRank = a.rank.compareTo(b.rank);
        return byRank != 0 ? byRank : a.quote.symbol.compareTo(b.quote.symbol);
      });
  return [for (final entry in ranked) entry.quote];
}

/// Where [typed] sits inside [text] as written, or null when it does not.
({int start, int end})? matchRange(String text, String typed) {
  final query = foldText(typed);
  if (query.isEmpty) return null;
  final folded = StringBuffer();
  final origins = <int>[];
  for (var i = 0; i < text.length; i++) {
    final char = foldChar(text[i]);
    folded.write(char);
    origins.addAll(List.filled(char.length, i));
  }
  final at = folded.toString().indexOf(query);
  if (at < 0) return null;
  return (start: origins[at], end: origins[at + query.length - 1] + 1);
}

/// Whether [typed] can stand as a symbol nobody has listed.
bool isTypableSymbol(PriceKind kind, String typed) => !validateAlert(
  AlertForm(kind: kind, symbol: typed, target: '1'),
).containsKey(AlertField.symbol);
