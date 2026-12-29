import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../soon/coming_soon_screen.dart';
import 'debt_style.dart';

/// The statement of an account with one person, laid out as the sheet that
/// gets shared with them.
class StatementScreen extends ConsumerWidget {
  const StatementScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(personStatementProvider(id));
    final statement = async.value;
    return Scaffold(
      backgroundColor: NasehExtraColors.paperBackdrop,
      appBar: NasehAppBar(
        title: 'كشف حساب',
        action: NasehIconButton(
          icon: Lucide.download,
          tooltip: 'حفظ PDF',
          onPressed: () => context.push(SoonFeature.statementShare.location),
        ),
      ),
      body: statement == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(personStatementProvider(id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
              children: [
                for (final currency in statement.currencies)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: _Document(
                      person: statement.person,
                      currency: currency,
                    ),
                  ),
                if (statement.currencies.isEmpty)
                  NasehText(
                    'مفيش حركات لسه.',
                    textAlign: TextAlign.center,
                    style: NasehType.body.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                const SizedBox(height: 14),
                NasehButton(
                  label: 'ابعته على واتساب',
                  variant: NasehButtonVariant.brand,
                  icon: Lucide.send,
                  onPressed: () =>
                      context.push(SoonFeature.statementShare.location),
                ),
                const SizedBox(height: 14),
                NasehButton(
                  label: 'حفظ PDF',
                  variant: NasehButtonVariant.secondary,
                  icon: Lucide.download,
                  onPressed: () =>
                      context.push(SoonFeature.statementShare.location),
                ),
              ],
            ),
    );
  }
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
                  tr('كشف حساب · ${person.name}', 'Statement · ${person.name}'),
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
                  tr(
                    balance == 0
                        ? tr('خلصتوا حسابكم', 'Settled')
                        : balance > 0
                        ? 'الصافي: ${person.name} عليه'
                        : 'الصافي: عليك لـ${person.name}',
                    balance == 0
                        ? 'You are all settled'
                        : balance > 0
                        ? '${person.name} owes you'
                        : 'You owe ${person.name}',
                  ),
                  style: NasehType.bodyStrong,
                ),
              ),
              MoneyText(
                balance.abs(),
                currency: currency.currency,
                color: balance < 0
                    ? NasehColors.danger500
                    : NasehColors.brand600,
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
            '${formatPattern('dd/MM', entry.date.toLocal())} · '
            '${statementEntryLabel(entry)}',
            style: NasehType.caption.copyWith(color: ink),
          ),
        ),
        Expanded(
          child: Text(change, textDirection: TextDirection.rtl, style: cell),
        ),
        Expanded(
          child: Text(
            formatAmount(entry.runningBalance),
            textDirection: TextDirection.ltr,
            textAlign: TextAlign.start,
            style: cell,
          ),
        ),
      ],
    );
  }
}
