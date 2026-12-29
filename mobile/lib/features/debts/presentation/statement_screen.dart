import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'dart:ui' as ui;

import 'package:flutter/rendering.dart' show RenderRepaintBoundary;
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/platform/web_pages.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../settings/data/settings_export.dart';
import '../application/share_text.dart';
import 'debt_style.dart';
import '../../../core/format/format.dart';

/// The statement of an account with one person, laid out as the sheet that
/// gets shared with them.
class StatementScreen extends ConsumerStatefulWidget {
  const StatementScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<StatementScreen> createState() => _StatementScreenState();
}

class _StatementScreenState extends ConsumerState<StatementScreen> {
  static const _imageScale = 3.0;

  final _sheetKey = GlobalKey();
  bool _saving = false;

  void _message(String text) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: NasehText(text)));

  Future<void> _send(PersonStatement statement) async {
    final opened = await openWhatsApp(statementText(statement));
    if (!opened && mounted) _message('مقدرناش نفتح واتساب. جرّب تاني.');
  }

  Future<void> _save() async {
    final sheet = _sheetKey.currentContext?.findRenderObject();
    if (sheet is! RenderRepaintBoundary) return;
    setState(() => _saving = true);
    try {
      final image = await sheet.toImage(pixelRatio: _imageScale);
      final data = await image.toByteData(format: ui.ImageByteFormat.png);
      image.dispose();
      final saved = await ref
          .read(exportFileSaverProvider)
          .save(
            TransactionExport(
              fileName: 'naseh-statement.png',
              mimeType: 'image/png',
              bytes: data!.buffer.asUint8List(),
            ),
          );
      if (saved && mounted) _message('الصورة اتحفظت.');
    } on PlatformException {
      if (mounted) _message('مقدرناش نحفظ الصورة. جرّب تاني.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(personStatementProvider(widget.id));
    final statement = async.value;
    return Scaffold(
      backgroundColor: Theme.of(context).brightness == Brightness.dark
          ? null
          : NasehExtraColors.paperBackdrop,
      appBar: const NasehAppBar(title: 'كشف حساب'),
      body: statement == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(personStatementProvider(widget.id)),
            )
          : SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: statement.currencies.isEmpty
                    ? [
                        NasehText(
                          'مفيش حركات لسه.',
                          textAlign: TextAlign.center,
                          style: NasehType.body.copyWith(
                            color: NasehPalette.of(context).muted,
                          ),
                        ),
                      ]
                    : _sheet(statement),
              ),
            ),
    );
  }

  List<Widget> _sheet(PersonStatement statement) => [
    RepaintBoundary(
      key: _sheetKey,
      child: Column(
        children: [
          for (final currency in statement.currencies)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: _Document(person: statement.person, currency: currency),
            ),
        ],
      ),
    ),
    const SizedBox(height: 14),
    NasehButton(
      label: 'ابعته على واتساب',
      variant: NasehButtonVariant.brand,
      icon: Lucide.send,
      onPressed: () => _send(statement),
    ),
    const SizedBox(height: 14),
    NasehButton(
      label: 'احفظه صورة',
      variant: NasehButtonVariant.secondary,
      icon: Lucide.download,
      onPressed: _saving ? null : _save,
    ),
  ];
}

class _Document extends StatelessWidget {
  const _Document({required this.person, required this.currency});

  final PersonRef person;
  final StatementCurrency currency;

  @override
  Widget build(BuildContext context) {
    final entries = currency.entries;
    final balance = currency.totals.balance;
    final muted = NasehType.micro.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(
            color: Color(0x14000000),
            blurRadius: 20,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          Row(
            spacing: 8,
            children: [
              const LogoMark(size: 28),
              Expanded(
                child: Text(
                  tr(
                    'كشف حساب · \u2068${person.name}\u2069',
                    'Statement · \u2068${person.name}\u2069',
                  ),
                  style: NasehType.h3,
                ),
              ),
            ],
          ),
          if (entries.isNotEmpty)
            Text(
              tr(
                'من ${formatPattern('d MMMM y', entries.first.date.toLocal())} '
                    'لـ ${formatPattern('d MMMM y', entries.last.date.toLocal())} · اتعمل بـ ناصح',
                'From ${formatPattern('d MMMM y', entries.first.date.toLocal())} '
                    'to ${formatPattern('d MMMM y', entries.last.date.toLocal())} · Made with Naseh',
              ),
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          const _Rule(),
          Row(
            children: [
              Expanded(child: NasehText('البيان', style: muted)),
              Expanded(child: NasehText('المبلغ', style: muted)),
              Expanded(child: NasehText('الرصيد', style: muted)),
            ],
          ),
          for (final entry in entries) _Line(entry: entry),
          const _Rule(),
          Row(
            children: [
              Expanded(
                child: Text(
                  statementNet(person.name, balance),
                  style: NasehType.bodyStrong,
                ),
              ),
              MoneyText(
                balance.abs(),
                currency: currency.currency,
                color: balance < 0
                    ? context.tone(NasehColors.danger500)
                    : context.tone(NasehColors.brand600),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule();

  @override
  Widget build(BuildContext context) =>
      Divider(height: 1, thickness: 1, color: NasehPalette.of(context).line);
}

class _Line extends StatelessWidget {
  const _Line({required this.entry});

  final StatementEntry entry;

  @override
  Widget build(BuildContext context) {
    final change = statementRaisesBalance(entry)
        ? formatAmount(entry.amount)
        : '− ${formatAmount(entry.amount)}';
    final ink = NasehPalette.of(context).ink;
    final cell = NasehType.captionMedium.copyWith(color: ink);
    return Row(
      children: [
        Expanded(
          child: Text(
            joinDetails([
              formatPattern('dd/MM', entry.date.toLocal()),
              statementEntryLabel(entry),
            ]),
            style: NasehType.caption.copyWith(color: ink),
          ),
        ),
        Expanded(child: Text(change, style: cell)),
        Expanded(
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: Text(
              formatAmount(entry.runningBalance),
              textDirection: TextDirection.ltr,
              style: cell,
            ),
          ),
        ),
      ],
    );
  }
}
