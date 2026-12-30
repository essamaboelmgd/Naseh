import '../../finance/data/wealth_models.dart';

const maxSymbolMatches = 5;

/// One spelling for the letters people type interchangeably:
/// "أوراسكوم" finds "اوراسكوم". Alef forms, alef maqsura and ta marbuta.
String _fold(String text) => text
    .toLowerCase()
    .replaceAll(RegExp('[\u064b-\u0652\u0640]'), '')
    .replaceAll(RegExp('[\u0623\u0625\u0622]'), '\u0627')
    .replaceAll('\u0649', '\u064a')
    .replaceAll('\u0629', '\u0647')
    .trim();

int _rank(PriceQuote quote, String query) {
  final symbol = _fold(quote.symbol);
  final name = _fold(quote.name ?? '');
  if (symbol == query) return 0;
  if (symbol.startsWith(query)) return 1;
  if (name.startsWith(query)) return 2;
  if (name.contains(query)) return 3;
  return symbol.contains(query) ? 4 : -1;
}

/// The shares closest to what was typed, by symbol or by name.
List<PriceQuote> searchQuotes(List<PriceQuote> quotes, String typed) {
  final query = _fold(typed);
  if (query.isEmpty) return const [];
  final ranked =
      [
        for (final quote in quotes)
          if (_rank(quote, query) case final rank when rank >= 0)
            (rank: rank, quote: quote),
      ]..sort((a, b) {
        final byRank = a.rank.compareTo(b.rank);
        return byRank != 0 ? byRank : a.quote.symbol.compareTo(b.quote.symbol);
      });
  return [for (final entry in ranked.take(maxSymbolMatches)) entry.quote];
}
