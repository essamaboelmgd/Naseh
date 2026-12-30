import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/wealth_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/holding_form.dart';
import '../application/symbol_search.dart';
import 'holding_form_sheet.dart' show formatFullDate;

/// Finds a share by company name or symbol and shows its last close. A symbol
/// that is not listed can still be typed.
class StockSearchField extends StatelessWidget {
  const StockSearchField({
    super.key,
    required this.controller,
    required this.quotes,
    required this.onPicked,
    this.error,
  });

  final TextEditingController controller;
  final List<PriceQuote> quotes;
  final ValueChanged<PriceQuote> onPicked;
  final String? error;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      final symbol = normalizedSymbol(controller.text);
      final chosen = quotes
          .where((quote) => quote.symbol == symbol)
          .firstOrNull;
      final matches = chosen == null
          ? searchQuotes(quotes, controller.text)
          : const <PriceQuote>[];
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LabeledField(
            label: tr('السهم', 'Stock'),
            controller: controller,
            hint: tr('اسم الشركة أو رمزها', 'Company name or symbol'),
            helper: chosen == null ? null : _lastClose(chosen),
            maxLength: 40,
            error: error,
          ),
          if (matches.isNotEmpty) ...[
            const SizedBox(height: 8),
            _Matches(quotes: matches, onPicked: onPicked),
          ],
        ],
      );
    },
  );

  static String _lastClose(PriceQuote quote) {
    final price = formatAmount(quote.price);
    final day = quote.asOf == null ? '' : formatFullDate(quote.asOf!.toLocal());
    return tr(
      'آخر إقفال $price ج.م${day.isEmpty ? '' : '، $day'}',
      'Last close: $price EGP${day.isEmpty ? '' : ', $day'}',
    );
  }
}

class _Matches extends StatelessWidget {
  const _Matches({required this.quotes, required this.onPicked});

  final List<PriceQuote> quotes;
  final ValueChanged<PriceQuote> onPicked;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final muted = NasehTextStyles.caption.copyWith(color: palette.muted);
    return Material(
      color: palette.surface,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: palette.line),
        borderRadius: BorderRadius.circular(NasehRadius.sm),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (final quote in quotes)
            InkWell(
              onTap: () => onPicked(quote),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 10,
                ),
                child: Row(
                  spacing: 12,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            quote.name ?? quote.symbol,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NasehTextStyles.bodyStrong.copyWith(
                              color: palette.ink,
                            ),
                          ),
                          Text(quote.symbol, style: muted),
                        ],
                      ),
                    ),
                    Text(
                      '${formatAmount(quote.price)} ${currencyLabel('EGP')}',
                      style: muted,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
