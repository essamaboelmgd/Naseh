import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_style.dart';
import 'debt_widgets.dart';

final _day = DateFormat('d MMM y', 'ar_EG');

/// Every debt and payment with one person, with the balance after each line.
class StatementScreen extends ConsumerWidget {
  const StatementScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(personStatementProvider(id));
    final statement = async.value;
    return Scaffold(
      appBar: const NasehAppBar(),
      body: statement == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(personStatementProvider(id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                Text(
                  'كشف حساب ${statement.person.name}',
                  style: NasehTextStyles.h1,
                ),
                const SizedBox(height: 16),
                if (statement.currencies.isEmpty)
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Center(child: QuietText('مفيش حركات لسه.')),
                    ),
                  ),
                for (final currency in statement.currencies)
                  _CurrencySection(currency: currency),
              ],
            ),
    );
  }
}

class _CurrencySection extends StatelessWidget {
  const _CurrencySection({required this.currency});

  final StatementCurrency currency;

  @override
  Widget build(BuildContext context) {
    final totals = currency.totals;
    final code = currency.currency;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const QuietText('الرصيد'),
              MoneyText(
                totals.balance,
                currency: code,
                style: NasehTextStyles.numberL,
                signed: true,
                color: totals.balance < 0 ? NasehColors.danger500 : null,
              ),
              const SizedBox(height: 8),
              _Total(label: 'سلّفته', value: totals.lent, currency: code),
              _Total(
                label: 'رجّعلك',
                value: totals.receivedBack,
                currency: code,
              ),
              _Total(
                label: 'استلفت منه',
                value: totals.borrowed,
                currency: code,
              ),
              _Total(label: 'سدّدتله', value: totals.paidBack, currency: code),
              const Divider(height: 24, color: NasehColors.lineDefault),
              for (final entry in currency.entries)
                _EntryRow(entry: entry, currency: code),
            ],
          ),
        ),
      ),
    );
  }
}

class _Total extends StatelessWidget {
  const _Total({
    required this.label,
    required this.value,
    required this.currency,
  });

  final String label;
  final int value;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(child: QuietText(label)),
          MoneyText(value, currency: currency),
        ],
      ),
    );
  }
}

class _EntryRow extends StatelessWidget {
  const _EntryRow({required this.entry, required this.currency});

  final StatementEntry entry;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final isDebt = entry.kind == StatementKind.debt;
    final towardsUser = (entry.direction == DebtDirection.lent) == isDebt;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          IconBadge(
            icon: isDebt ? Lucide.receipt : Lucide.check,
            tone: isDebt ? 'orange' : 'green',
            size: 36,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  entry.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehTextStyles.bodyStrong,
                ),
                QuietText(
                  '${statementEntryLabel(entry)} · ${_day.format(entry.date.toLocal())}',
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              MoneyText(
                towardsUser ? entry.amount : -entry.amount,
                currency: currency,
                signed: true,
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const QuietText('الرصيد '),
                  Text(
                    formatSigned(entry.runningBalance),
                    textDirection: TextDirection.ltr,
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehColors.ink600,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}
