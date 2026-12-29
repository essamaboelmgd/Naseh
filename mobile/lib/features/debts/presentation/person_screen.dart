import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/platform/web_pages.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_filter.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/share_text.dart';
import 'debt_sheet.dart';
import 'debt_style.dart';
import 'debt_widgets.dart';
import 'person_picker.dart';
import 'person_sheet.dart';
import 'settle_sheet.dart';
import '../../../core/localization/app_language.dart';

class PersonScreen extends ConsumerStatefulWidget {
  const PersonScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<PersonScreen> createState() => _PersonScreenState();
}

class _PersonScreenState extends ConsumerState<PersonScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function(FinanceActions actions) action,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<void> _settle(Person person, DebtDirection direction) async {
    final messenger = ScaffoldMessenger.of(context);
    final lent = direction == DebtDirection.lent;
    final amount = lent ? person.balance.lent : person.balance.borrowed;
    final choice = await showSettleSheet(
      context,
      title: lent
          ? tr('استلم كل اللي ليك', 'Collect everything owed to you')
          : tr('سدد كل اللي عليك', 'Settle everything you owe'),
      message:
          '${formatMoney(amount, currency: person.balance.currency)} '
          '${lent ? tr('من', 'from') : tr('لـ', 'to')} ${person.name}.',
      confirmLabel: lent
          ? tr('سجّل الاستلام', 'Record payment received')
          : tr('سجّل السداد', 'Record payment'),
      accountLabel: lent
          ? tr('هيدخل في حساب', 'Add to account')
          : tr('هيتسحب من حساب', 'Will come from account'),
    );
    if (choice == null || !mounted) return;
    await _run((actions) async {
      await actions.settlePerson(
        widget.id,
        direction: direction,
        accountId: choice.accountOrNull,
      );
      messenger.showSnackBar(const SnackBar(content: NasehText('اتسدد كله.')));
    });
  }

  Future<void> _merge(Person person) async {
    final target = await showPersonPicker(
      context,
      title: tr('ضم ${person.name} لمين؟', 'Merge ${person.name} with whom?'),
      allowNew: false,
      excludeIds: {person.id},
    );
    if (target == null || target.personId == null || !mounted) return;
    final confirmed = await _confirm(
      title: tr(
        'تضم ${person.name} جوّه ${target.name}؟',
        'Merge ${person.name} into ${target.name}?',
      ),
      message: tr(
        'كل ديونه هتتنقل لـ${target.name}، والاسم ده هيتمسح.',
        'All their debts move to ${target.name}, and this name is deleted.',
      ),
      action: 'اضمهم',
    );
    if (confirmed != true || !mounted) return;
    final router = GoRouter.of(context);
    await _run((actions) async {
      await actions.mergePerson(person.id, target.personId!);
      unawaited(router.pushReplacement('/people/${target.personId}'));
    });
  }

  Future<void> _delete(Person person) async {
    final confirmed = await _confirm(
      title: tr('تمسح ${person.name}؟', 'Delete ${person.name}?'),
      message: 'الشخص ده هيتمسح من القائمة.',
      action: 'امسحه',
    );
    if (confirmed != true || !mounted) return;
    final router = GoRouter.of(context);
    await _run((actions) async {
      await actions.deletePerson(person.id);
      router.pop();
    });
  }

  Future<bool?> _confirm({
    required String title,
    required String message,
    required String action,
  }) => showNasehConfirm(
    context,
    title: title,
    message: message,
    confirmLabel: action,
  );

  Future<void> _openMenu(Person person) => showModalBottomSheet<void>(
    context: context,
    useRootNavigator: true,
    showDragHandle: true,
    builder: (sheet) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const LucideIcon(Lucide.edit),
            title: const NasehText('تعديل البيانات'),
            onTap: () {
              Navigator.pop(sheet);
              showPersonSheet(context, person);
            },
          ),
          ListTile(
            enabled: !_busy,
            leading: const LucideIcon(Lucide.link),
            title: const NasehText('ضمّه لشخص تاني'),
            onTap: () {
              Navigator.pop(sheet);
              _merge(person);
            },
          ),
          ListTile(
            enabled: !_busy,
            leading: LucideIcon(
              Lucide.trash,
              color: context.tone(NasehColors.danger500),
            ),
            title: NasehText(
              'امسح',
              style: NasehType.body.copyWith(
                color: context.tone(NasehColors.danger600),
              ),
            ),
            onTap: () {
              Navigator.pop(sheet);
              _delete(person);
            },
          ),
        ],
      ),
    ),
  );

  Future<void> _remind(Person person) async {
    final messenger = ScaffoldMessenger.of(context);
    final opened = await openWhatsApp(
      reminderText(person),
      phone: person.phone,
    );
    if (opened) return;
    messenger.showSnackBar(
      const SnackBar(content: NasehText('مقدرناش نفتح واتساب. جرّب تاني.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(personProvider(widget.id));
    final person = async.value;
    final statement = ref.watch(personStatementProvider(widget.id)).value;
    final debts = ref.watch(debtsProvider(DebtFilter(personId: widget.id)));

    return Scaffold(
      appBar: NasehAppBar(
        verbatim: true,
        title: person?.name ?? '',
        action: person == null
            ? null
            : NasehIconButton(
                icon: Lucide.more,
                tooltip: 'المزيد',
                onPressed: () => _openMenu(person),
              ),
      ),
      body: person == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(personProvider(widget.id)),
            )
          : Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                    children: [
                      _Header(person: person),
                      const SizedBox(height: 14),
                      _Actions(
                        onRemind: person.balance.net > 0
                            ? () => _remind(person)
                            : null,
                        onStatement: () =>
                            context.push('/people/${person.id}/statement'),
                        onSettle: _busy ? null : () => _settleAll(person),
                        onLend: () => showDebtSheet(
                          context,
                          person: person.ref,
                          direction: DebtDirection.lent,
                        ),
                      ),
                      ErrorText(_error),
                      const SizedBox(height: 14),
                      const SectionHeader(title: 'سجل الحساب'),
                      const SizedBox(height: 14),
                      _History(statement: statement),
                      if (debts.value case final list?
                          when list.items.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        const SectionHeader(title: 'الديون'),
                        const SizedBox(height: 14),
                        NasehCard(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 2,
                          ),
                          child: Column(
                            children: [
                              for (final debt in list.items)
                                DebtTile(debt: debt),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                _BottomBar(
                  onLend: () => showDebtSheet(
                    context,
                    person: person.ref,
                    direction: DebtDirection.lent,
                  ),
                  onSettle: _busy ? null : () => _settleAll(person),
                ),
              ],
            ),
    );
  }

  Future<void> _settleAll(Person person) {
    final balance = person.balance;
    final direction = balance.lent >= balance.borrowed
        ? DebtDirection.lent
        : DebtDirection.borrowed;
    return _settle(person, direction);
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.person});

  final Person person;

  @override
  Widget build(BuildContext context) {
    final balance = person.balance;
    final net = balance.net;
    final color = net == 0
        ? NasehPalette.of(context).muted
        : net > 0
        ? context.tone(NasehColors.brand600)
        : context.tone(NasehColors.danger500);
    final caption = net == 0
        ? tr('خلصتوا حسابكم', 'Settled')
        : net > 0
        ? tr('${person.name} عليه ليك', '${person.name} owes you')
        : tr('عليك لـ${person.name}', 'You owe ${person.name}');
    return Column(
      spacing: 14,
      children: [
        PersonAvatar(name: person.name, size: 56),
        Text(
          caption,
          style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          spacing: 8,
          children: [
            Text(
              formatAmount(net.abs()),
              textDirection: TextDirection.ltr,
              style: NasehType.display.copyWith(color: color),
            ),
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text(
                currencyLabel(balance.currency),
                style: NasehType.h3.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ),
          ],
        ),
        for (final other in balance.otherCurrencies)
          Text(
            '${tr('وبعملة ${currencyLabel(other.currency)}: ', 'In ${currencyLabel(other.currency)}: ')}'
            '${tr('ليك ${formatAmount(other.lent)} · عليك ${formatAmount(other.borrowed)}', 'owed to you ${formatAmount(other.lent)} · you owe ${formatAmount(other.borrowed)}')}',
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
        if (person.note != null && person.note!.isNotEmpty)
          Text(
            person.note!,
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
      ],
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.onRemind,
    required this.onStatement,
    required this.onSettle,
    required this.onLend,
  });

  final VoidCallback? onRemind;
  final VoidCallback onStatement;
  final VoidCallback? onSettle;
  final VoidCallback onLend;

  @override
  Widget build(BuildContext context) {
    return Row(
      spacing: 10,
      children: [
        _Action(
          label: 'فكّره',
          icon: Lucide.send,
          style: NasehIconStyle.brandSoft,
          onTap: onRemind,
        ),
        _Action(label: 'كشف حساب', icon: Lucide.download, onTap: onStatement),
        _Action(label: 'سداد', icon: Lucide.arrowDown, onTap: onSettle),
        _Action(
          label: 'سلفة',
          icon: Lucide.arrowUp,
          style: NasehIconStyle.ink,
          onTap: onLend,
        ),
      ],
    );
  }
}

class _Action extends StatelessWidget {
  const _Action({
    required this.label,
    required this.icon,
    required this.onTap,
    this.style = NasehIconStyle.white,
  });

  final String label;
  final LucideIconData icon;
  final VoidCallback? onTap;
  final NasehIconStyle style;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        spacing: 6,
        children: [
          NasehIconButton(
            icon: icon,
            tooltip: label,
            style: style,
            size: 48,
            onPressed: onTap,
          ),
          NasehText(label, style: NasehType.captionMedium),
        ],
      ),
    );
  }
}

class _History extends StatelessWidget {
  const _History({required this.statement});

  final PersonStatement? statement;

  @override
  Widget build(BuildContext context) {
    final currency = statement?.currencies.firstOrNull;
    final entries = currency?.entries.reversed.toList() ?? const [];
    return SizedBox(
      width: double.infinity,
      child: NasehCard(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        child: entries.isEmpty
            ? Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text(
                  statement == null
                      ? '...'
                      : tr('مفيش حركات لسه.', 'No activity yet.'),
                  style: NasehType.body.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              )
            : Column(
                children: [
                  for (final entry in entries)
                    StatementRow(entry: entry, currency: currency!.currency),
                ],
              ),
      ),
    );
  }
}

class _BottomBar extends StatelessWidget {
  const _BottomBar({required this.onLend, required this.onSettle});

  final VoidCallback onLend;
  final VoidCallback? onSettle;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 34),
        child: Row(
          spacing: 10,
          children: [
            Expanded(
              child: NasehButton(label: 'سجّل سلفة', onPressed: onLend),
            ),
            Expanded(
              child: NasehButton(
                label: 'سجّل سداد',
                icon: Lucide.arrowDown,
                variant: NasehButtonVariant.secondary,
                onPressed: onSettle,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
