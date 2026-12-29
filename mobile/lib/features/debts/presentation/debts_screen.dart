import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/advisor_tip.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_filter.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import 'debt_sheet.dart';
import 'debt_style.dart';
import '../../../core/localization/app_language.dart';

enum _PeopleFilter {
  all('الكل'),
  lent('ليك'),
  borrowed('عليك'),
  settled('خلصانين');

  const _PeopleFilter(this.label);

  final String label;

  bool matches(Person person) {
    final net = person.balance.net;
    return switch (this) {
      all => true,
      lent => net > 0,
      borrowed => net < 0,
      settled => net == 0,
    };
  }
}

/// Everyone the user owes or is owed by, with the total each way.
class DebtsScreen extends ConsumerStatefulWidget {
  const DebtsScreen({super.key});

  @override
  ConsumerState<DebtsScreen> createState() => _DebtsScreenState();
}

class _DebtsScreenState extends ConsumerState<DebtsScreen> {
  _PeopleFilter _filter = _PeopleFilter.all;
  bool _searching = false;
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final people = ref.watch(peopleProvider(_query));
    final summary = ref.watch(debtsProvider(const DebtFilter())).value?.summary;
    final list = people.value?.people;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref
              ..invalidate(peopleProvider)
              ..invalidate(debtsProvider);
            await ref
                .read(peopleProvider(_query).future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'الديون والناس',
                actions: [
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'دين جديد',
                    style: NasehIconStyle.ink,
                    onPressed: () =>
                        showDebtSheet(context, direction: DebtDirection.lent),
                  ),
                  NasehIconButton(
                    icon: _searching ? Lucide.close : Lucide.search,
                    tooltip: 'دوّر على شخص',
                    onPressed: () => setState(() {
                      _searching = !_searching;
                      if (!_searching) _query = '';
                    }),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (_searching) ...[
                TextField(
                  autofocus: true,
                  onChanged: (value) => setState(() => _query = value.trim()),
                  decoration: InputDecoration(
                    hintText: nasehTranslate(context, 'دوّر بالاسم'),
                    prefixIcon: const FieldIcon(Lucide.search),
                  ),
                ),
                const SizedBox(height: 14),
              ],
              if (list == null)
                AsyncBody(
                  error: people.hasError ? errorMessage(people.error!) : null,
                  onRetry: () => ref.invalidate(peopleProvider(_query)),
                )
              else
                ..._content(context, list, summary),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _content(
    BuildContext context,
    List<Person> everyone,
    DebtSummary? summary,
  ) {
    if (everyone.isEmpty && _query.isEmpty) {
      return [const _EmptyPeople()];
    }
    final shown = [
      for (final person in everyone)
        if (_filter.matches(person)) person,
    ];
    return [
      if (summary != null) ...[
        _Totals(summary: summary, people: everyone),
        const SizedBox(height: 14),
      ],
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final filter in _PeopleFilter.values)
            NasehChip(
              label: filter.label,
              selected: filter == _filter,
              onTap: () => setState(() => _filter = filter),
            ),
        ],
      ),
      const SizedBox(height: 14),
      NasehCard(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        child: shown.isEmpty
            ? Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: NasehText(
                  'مفيش حد هنا.',
                  style: NasehType.body.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              )
            : Column(
                children: [
                  for (final person in shown) _PersonRow(person: person),
                ],
              ),
      ),
      if (summary != null && summary.highDebt) ...[
        const SizedBox(height: 14),
        const _HighDebtWarning(),
      ],
      const SizedBox(height: 14),
      AdvisorTip(
        body: 'اسأل ناصح عن ديونك وإيه أول حاجة تسدّدها.',
        onTap: () => context.go('/naseh'),
      ),
      const SizedBox(height: 14),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton(
          onPressed: () => context.push('/splits'),
          child: const NasehText('فواتير متقسمة'),
        ),
      ),
    ];
  }
}

class _Totals extends StatelessWidget {
  const _Totals({required this.summary, required this.people});

  final DebtSummary summary;
  final List<Person> people;

  @override
  Widget build(BuildContext context) {
    final owedTo = people.where((p) => p.balance.lent > 0).length;
    final owing = people.where((p) => p.balance.borrowed > 0).length;
    return Row(
      spacing: 10,
      children: [
        Expanded(
          child: _TotalCard(
            label: 'ليك عند الناس',
            value: summary.lent,
            currency: summary.currency,
            color: context.tone(NasehColors.brand600),
            footer: owedTo == 0
                ? tr('مفيش حد', 'No one')
                : tr('عند ${_people(owedTo)}', 'From ${_people(owedTo)}'),
          ),
        ),
        Expanded(
          child: _TotalCard(
            label: 'عليك للناس',
            value: summary.borrowed,
            currency: summary.currency,
            color: context.tone(NasehColors.danger500),
            footer: owing == 0
                ? tr('مفيش حد', 'No one')
                : tr('لـ${_people(owing)}', 'To ${_people(owing)}'),
          ),
        ),
      ],
    );
  }

  static String _people(int count) => switch (count) {
    1 => tr('شخص واحد', '1 person'),
    2 => tr('شخصين', '2 people'),
    <= 10 => tr('${formatCount(count)} أشخاص', '${formatCount(count)} people'),
    _ => tr('${formatCount(count)} شخص', '${formatCount(count)} people'),
  };
}

class _TotalCard extends StatelessWidget {
  const _TotalCard({
    required this.label,
    required this.value,
    required this.currency,
    required this.color,
    required this.footer,
  });

  final String label;
  final int value;
  final String currency;
  final Color color;
  final String footer;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return SizedBox(
      width: double.infinity,
      child: NasehCard(
        radius: 18,
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 2,
          children: [
            NasehText(label, style: muted),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 6,
              children: [
                Text(
                  formatAmount(value),
                  textDirection: TextDirection.ltr,
                  style: NasehType.numberM.copyWith(color: color),
                ),
                Text(
                  currencyLabel(currency),
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
            Text(footer, style: muted),
          ],
        ),
      ),
    );
  }
}

class _PersonRow extends StatelessWidget {
  const _PersonRow({required this.person});

  final Person person;

  @override
  Widget build(BuildContext context) {
    final net = person.balance.net;
    final settled = net == 0;
    final color = settled
        ? NasehPalette.of(context).muted
        : net > 0
        ? context.tone(NasehColors.brand600)
        : context.tone(NasehColors.danger500);
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return InkWell(
      key: ValueKey('person-${person.id}'),
      onTap: () => context.push('/people/${person.id}'),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          spacing: 12,
          children: [
            PersonAvatar(name: person.name),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 1,
                children: [
                  Text(person.name, style: NasehType.bodyStrong),
                  Row(
                    spacing: 3,
                    children: [
                      Flexible(
                        child: Text(
                          settled && person.debtCount > 0
                              ? tr('خلصتوا حسابكم', 'Settled')
                              : _count(person.debtCount),
                          style: muted,
                        ),
                      ),
                      if (settled && person.debtCount > 0)
                        LucideIcon(
                          Lucide.check,
                          size: 12,
                          color: NasehPalette.of(context).muted,
                        ),
                    ],
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 1,
              children: [
                Text(
                  formatMoney(net.abs(), currency: person.balance.currency),
                  style: NasehType.bodyStrong.copyWith(color: color),
                ),
                Text(
                  settled
                      ? tr('خلصان', 'Settled')
                      : net > 0
                      ? tr('ليك', 'Owed to you')
                      : tr('عليك', 'You owe'),
                  style: muted,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static String _count(int count) => count == 0
      ? tr('من غير ديون', 'No debts')
      : count == 1
      ? tr('دين واحد', '1 debt')
      : tr('${debtCount(count)} مفتوحين', '${debtCount(count)} open');
}

class _HighDebtWarning extends StatelessWidget {
  const _HighDebtWarning();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: NasehCard(
        color: context.tone(NasehColors.warning50),
        bordered: false,
        child: Row(
          spacing: 12,
          children: [
            const LucideIcon(Lucide.alert, color: NasehColors.warning500),
            Expanded(
              child: NasehText(
                'الديون اللي عليك كبيرة بالنسبة لدخلك. ابدأ بسداد الأكبر.',
                style: NasehType.bodyStrong,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyPeople extends StatelessWidget {
  const _EmptyPeople();

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Lucide.users,
      title: 'مفيش ديون',
      body: 'سجّل اللي سلّفته أو استلفته، وهنفكّرك بيه.',
      action: Builder(
        builder: (context) => TextButton(
          onPressed: () =>
              showDebtSheet(context, direction: DebtDirection.lent),
          child: const NasehText('دين جديد'),
        ),
      ),
    );
  }
}
