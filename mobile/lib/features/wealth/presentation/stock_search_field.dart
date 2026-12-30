import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../application/holding_form.dart';
import '../application/symbol_search.dart';
import 'holding_form_sheet.dart' show formatFullDate;

/// The chosen share or coin with its last close. Tapping it searches the whole
/// price list; a symbol that is not listed can still be used.
class StockSearchField extends ConsumerWidget {
  const StockSearchField({
    super.key,
    required this.controller,
    this.kind = PriceKind.stock,
    this.onPicked,
    this.error,
    this.enabled = true,
  });

  final TextEditingController controller;
  final PriceKind kind;

  /// Called with null when the symbol picked is not listed.
  final ValueChanged<PriceQuote?>? onPicked;
  final String? error;
  final bool enabled;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final quotes =
        ref.watch(priceQuotesProvider(kind)).value ?? const <PriceQuote>[];
    final stock = kind == PriceKind.stock;
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final symbol = normalizedSymbol(controller.text);
        final chosen = quotes
            .where((quote) => quote.symbol == symbol)
            .firstOrNull;
        final name = chosen?.name;
        final text = symbol.isEmpty
            ? null
            : name == null
            ? symbol
            : '$name ($symbol)';
        final label = stock ? tr('السهم', 'Stock') : tr('العملة', 'Coin');
        final palette = NasehPalette.of(context);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            FieldLabel(label),
            Semantics(
              button: enabled,
              label: label,
              child: InkWell(
                borderRadius: BorderRadius.circular(NasehShape.field),
                onTap: enabled ? () => _pick(context, symbol) : null,
                child: InputDecorator(
                  decoration: InputDecoration(
                    helperText: chosen == null ? null : _lastClose(chosen),
                    helperMaxLines: 3,
                    errorText: error,
                    errorMaxLines: 3,
                    suffixIcon: enabled
                        ? const FieldIcon(Lucide.chevronDown)
                        : null,
                  ),
                  child: Text(
                    text ??
                        (stock
                            ? tr('اختار السهم', 'Choose a stock')
                            : tr('اختار العملة', 'Choose a coin')),
                    style: NasehType.body.copyWith(
                      color: text == null ? palette.subtle : palette.ink,
                    ),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Future<void> _pick(BuildContext context, String current) async {
    final picked = await showSelectSheet<({String symbol, PriceQuote? quote})>(
      context,
      (_) => _QuotePicker(kind: kind, current: current),
    );
    if (picked == null) return;
    controller.text = picked.symbol;
    onPicked?.call(picked.quote);
  }

  static String _lastClose(PriceQuote quote) {
    final price = formatAmount(quote.price);
    final day = quote.asOf == null ? '' : formatFullDate(quote.asOf!.toLocal());
    return tr(
      'آخر إقفال $price ج.م${day.isEmpty ? '' : '، $day'}',
      'Last close: $price EGP${day.isEmpty ? '' : ', $day'}',
    );
  }
}

class _QuotePicker extends ConsumerStatefulWidget {
  const _QuotePicker({required this.kind, required this.current});

  final PriceKind kind;
  final String current;

  @override
  ConsumerState<_QuotePicker> createState() => _QuotePickerState();
}

class _QuotePickerState extends ConsumerState<_QuotePicker> {
  String _query = '';

  bool get _stock => widget.kind == PriceKind.stock;

  @override
  Widget build(BuildContext context) {
    final provider = priceQuotesProvider(widget.kind);
    final quotes = ref.watch(provider);
    return SelectSheet(
      title: _stock
          ? tr('اختار السهم', 'Choose a stock')
          : tr('اختار العملة', 'Choose a coin'),
      searchHint: _stock
          ? tr('اسم الشركة أو رمزها', 'Company name or symbol')
          : tr('اسم العملة أو رمزها', 'Coin name or symbol'),
      autofocus: true,
      heightFactor: 0.92,
      fill: true,
      onSearch: (value) => setState(() => _query = value),
      child: quotes.when(
        skipLoadingOnRefresh: false,
        loading: () => _notice(
          tr('بنجيب الأسعار…', 'Loading prices…'),
          leading: const CircularProgressIndicator(),
        ),
        error: (_, _) => _notice(
          tr('معرفناش نجيب الأسعار.', 'Couldn’t load the prices.'),
          action: NasehButton(
            label: tr('حاول تاني', 'Try again'),
            size: NasehButtonSize.medium,
            variant: NasehButtonVariant.secondary,
            onPressed: () => ref.invalidate(provider),
          ),
        ),
        data: _list,
      ),
    );
  }

  Widget _list(List<PriceQuote> quotes) {
    final matches = searchQuotes(quotes, _query);
    final typed = normalizedSymbol(_query);
    if (matches.isEmpty) {
      return _notice(
        quotes.isEmpty
            ? tr(
                'الأسعار لسه ما وصلتش. اكتب الرمز فوق وكمّل.',
                'Prices haven’t arrived yet. Type the symbol above to go on.',
              )
            : isTypableSymbol(widget.kind, typed)
            ? tr('مفيش نتايج.', 'No results.')
            : tr(
                'مفيش نتايج. لو مش في القايمة، اكتب رمزه بحروف إنجليزي.',
                'No results. If it isn’t listed, type its symbol in English letters.',
              ),
      );
    }
    final unlisted =
        isTypableSymbol(widget.kind, typed) &&
        !matches.any((quote) => quote.symbol == typed);
    return ListView.builder(
      padding: const EdgeInsets.only(bottom: 12),
      itemCount: matches.length + (unlisted ? 1 : 0),
      itemBuilder: (context, index) => index == matches.length
          ? _useTyped(typed)
          : _QuoteRow(
              quote: matches[index],
              query: _query,
              selected: matches[index].symbol == widget.current,
              divided: index > 0,
              onTap: () => Navigator.pop(context, (
                symbol: matches[index].symbol,
                quote: matches[index],
              )),
            ),
    );
  }

  /// A message, scrollable so large text and the keyboard never clip it, with
  /// the typed symbol still usable under it.
  Widget _notice(String message, {Widget? leading, Widget? action}) {
    final typed = normalizedSymbol(_query);
    return ListView(
      padding: const EdgeInsets.fromLTRB(8, 24, 8, 16),
      children: [
        if (leading != null) ...[
          Center(child: leading),
          const SizedBox(height: 16),
        ],
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            message,
            textAlign: TextAlign.center,
            style: NasehType.body.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        ),
        const SizedBox(height: 16),
        if (action != null)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: action,
          ),
        if (isTypableSymbol(widget.kind, typed)) _useTyped(typed),
      ],
    );
  }

  Widget _useTyped(String symbol) => SelectRow(
    onTap: () => Navigator.pop(context, (symbol: symbol, quote: null)),
    child: Text(
      tr('استخدم الرمز «$symbol»', 'Use the symbol “$symbol”'),
      style: TextStyle(color: NasehPalette.of(context).brandInk),
    ),
  );
}

class _QuoteRow extends StatelessWidget {
  const _QuoteRow({
    required this.quote,
    required this.query,
    required this.selected,
    required this.divided,
    required this.onTap,
  });

  final PriceQuote quote;
  final String query;
  final bool selected;
  final bool divided;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final muted = NasehType.caption.copyWith(color: palette.muted);
    return Column(
      children: [
        if (divided)
          Divider(height: 1, indent: 24, endIndent: 24, color: palette.line),
        SelectRow(
          selected: selected,
          onTap: onTap,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _highlighted(
                quote.name ?? quote.symbol,
                palette,
                style: NasehType.body.copyWith(color: palette.ink),
              ),
              Wrap(
                spacing: 12,
                children: [
                  _highlighted(quote.symbol, palette, style: muted),
                  Text(
                    '${formatAmount(quote.price)} ${currencyLabel('EGP')}',
                    style: muted,
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _highlighted(
    String text,
    NasehPalette palette, {
    required TextStyle style,
  }) {
    final match = matchRange(text, query);
    if (match == null) return Text(text, style: style);
    final (:start, :end) = match;
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(text: text.substring(0, start) + _joint(text, start)),
          TextSpan(
            text:
                _joint(text, start) +
                text.substring(start, end) +
                _joint(text, end),
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: palette.brandInk,
            ),
          ),
          TextSpan(text: _joint(text, end) + text.substring(end)),
        ],
      ),
      style: style,
    );
  }

  static final _joinsNext = RegExp(
    '[\u0626\u0628\u062a-\u062e\u0633-\u063a\u0641-\u0647\u0649\u064a]',
  );
  static final _joinsPrevious = RegExp('[\u0622-\u064a]');

  /// A zero width joiner where a weight change splits a joined Arabic word, so
  /// the letters keep their shapes.
  static String _joint(String text, int at) =>
      at > 0 &&
          at < text.length &&
          _joinsNext.hasMatch(text[at - 1]) &&
          _joinsPrevious.hasMatch(text[at])
      ? '\u200d'
      : '';
}
