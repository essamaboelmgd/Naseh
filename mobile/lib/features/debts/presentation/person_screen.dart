import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_filter.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_sheet.dart';
import 'debt_style.dart';
import 'debt_widgets.dart';
import 'person_picker.dart';
import 'person_sheet.dart';
import 'settle_sheet.dart';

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
      title: lent ? 'استلم كل اللي ليك' : 'سدد كل اللي عليك',
      message:
          '${formatMoney(amount, currency: person.balance.currency)} '
          '${lent ? 'من' : 'لـ'} ${person.name}.',
      confirmLabel: lent ? 'سجّل الاستلام' : 'سجّل السداد',
      accountLabel: lent ? 'هيدخل في حساب' : 'هيتسحب من حساب',
    );
    if (choice == null || !mounted) return;
    await _run((actions) async {
      await actions.settlePerson(
        widget.id,
        direction: direction,
        accountId: choice.accountOrNull,
      );
      messenger.showSnackBar(const SnackBar(content: Text('اتسدد كله.')));
    });
  }

  Future<void> _merge(Person person) async {
    final target = await showPersonPicker(
      context,
      title: 'ضم ${person.name} لمين؟',
      allowNew: false,
      excludeIds: {person.id},
    );
    if (target == null || target.personId == null || !mounted) return;
    final confirmed = await _confirm(
      title: 'تضم ${person.name} جوّه ${target.name}؟',
      message: 'كل ديونه هتتنقل لـ${target.name}، والاسم ده هيتمسح.',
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
      title: 'تمسح ${person.name}؟',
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
  }) => showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context, false),
          child: const Text('إلغاء'),
        ),
        TextButton(
          onPressed: () => Navigator.pop(context, true),
          style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
          child: Text(action),
        ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(personProvider(widget.id));
    final person = async.value;
    final debts = ref.watch(debtsProvider(DebtFilter(personId: widget.id)));

    return Scaffold(
      appBar: const NasehAppBar(),
      body: person == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(personProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Header(person: person),
                const SizedBox(height: 16),
                _SettleActions(
                  person: person,
                  busy: _busy,
                  onSettle: (direction) => _settle(person, direction),
                ),
                ErrorText(_error),
                const SizedBox(height: 16),
                _DebtsCard(
                  person: person,
                  debts: debts.value?.items,
                  failed: debts.hasError,
                ),
                const SizedBox(height: 16),
                _ManageActions(
                  person: person,
                  busy: _busy,
                  onMerge: () => _merge(person),
                  onDelete: () => _delete(person),
                ),
              ],
            ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.person});

  final Person person;

  @override
  Widget build(BuildContext context) {
    final balance = person.balance;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                PersonAvatar(name: person.name, size: 56),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(person.name, style: NasehTextStyles.h2),
                      if (person.phone != null)
                        QuietText(formatPhone(person.phone)),
                    ],
                  ),
                ),
              ],
            ),
            if (person.aliases.isNotEmpty) ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final alias in person.aliases)
                    Chip(
                      label: Text(alias),
                      backgroundColor: NasehColors.bgSoft,
                      side: BorderSide.none,
                      shape: const StadiumBorder(),
                      labelStyle: NasehTextStyles.captionMedium,
                      visualDensity: VisualDensity.compact,
                    ),
                ],
              ),
            ],
            const SizedBox(height: 20),
            const QuietText('الصافي'),
            MoneyText(
              balance.net,
              currency: balance.currency,
              style: NasehTextStyles.numberL,
              signed: true,
              color: balance.net < 0 ? NasehColors.danger500 : null,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _Amount(
                    label: 'ليك',
                    value: balance.lent,
                    currency: balance.currency,
                    color: NasehColors.brand600,
                  ),
                ),
                Expanded(
                  child: _Amount(
                    label: 'عليك',
                    value: balance.borrowed,
                    currency: balance.currency,
                    color: NasehColors.danger500,
                  ),
                ),
              ],
            ),
            for (final other in balance.otherCurrencies)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: QuietText(
                  'وبعملة ${currencyLabel(other.currency)}: '
                  'ليك ${formatAmount(other.lent)} · عليك ${formatAmount(other.borrowed)}',
                ),
              ),
            if (person.note != null && person.note!.isNotEmpty) ...[
              const SizedBox(height: 12),
              QuietText(person.note!),
            ],
          ],
        ),
      ),
    );
  }
}

class _Amount extends StatelessWidget {
  const _Amount({
    required this.label,
    required this.value,
    required this.currency,
    required this.color,
  });

  final String label;
  final int value;
  final String currency;
  final Color color;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      QuietText(label),
      MoneyText(
        value,
        currency: currency,
        style: NasehTextStyles.numberM,
        color: color,
      ),
    ],
  );
}

class _SettleActions extends StatelessWidget {
  const _SettleActions({
    required this.person,
    required this.busy,
    required this.onSettle,
  });

  final Person person;
  final bool busy;
  final ValueChanged<DebtDirection> onSettle;

  @override
  Widget build(BuildContext context) {
    final lent = person.balance.lent > 0;
    final borrowed = person.balance.borrowed > 0;
    if (!lent && !borrowed) return const SizedBox.shrink();
    final both = lent && borrowed;
    return Column(
      children: [
        if (lent)
          NasehButton(
            label: both ? 'استلم كل اللي ليك' : 'سدد الكل',
            variant: NasehButtonVariant.brand,
            icon: Lucide.check,
            onPressed: busy ? null : () => onSettle(DebtDirection.lent),
          ),
        if (both) const SizedBox(height: 8),
        if (borrowed)
          NasehButton(
            label: both ? 'سدد كل اللي عليك' : 'سدد الكل',
            variant: both
                ? NasehButtonVariant.secondary
                : NasehButtonVariant.brand,
            icon: Lucide.check,
            onPressed: busy ? null : () => onSettle(DebtDirection.borrowed),
          ),
      ],
    );
  }
}

class _DebtsCard extends StatelessWidget {
  const _DebtsCard({
    required this.person,
    required this.debts,
    required this.failed,
  });

  final Person person;
  final List<Debt>? debts;
  final bool failed;

  @override
  Widget build(BuildContext context) {
    final list = debts;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('الديون', style: NasehTextStyles.h3),
                ),
                TextButton.icon(
                  onPressed: () => showDebtSheet(context, person: person.ref),
                  icon: const LucideIcon(Lucide.plus, size: 18),
                  label: const Text('دين جديد'),
                ),
              ],
            ),
            if (list == null)
              AsyncBody(error: failed ? 'مقدرناش نحمّل الديون.' : null)
            else if (list.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: QuietText('مفيش ديون مسجّلة.'),
              )
            else
              for (final debt in list) _DebtRow(debt: debt),
          ],
        ),
      ),
    );
  }
}

class _DebtRow extends StatelessWidget {
  const _DebtRow({required this.debt});

  final Debt debt;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DebtTile(debt: debt),
        Padding(
          padding: const EdgeInsetsDirectional.only(start: 4, bottom: 6),
          child: Row(
            children: [
              QuietText(debtDirectionPhrase(debt.direction)),
              const SizedBox(width: 8),
              DebtStatusPill(status: debt.status),
            ],
          ),
        ),
      ],
    );
  }
}

class _ManageActions extends StatelessWidget {
  const _ManageActions({
    required this.person,
    required this.busy,
    required this.onMerge,
    required this.onDelete,
  });

  final Person person;
  final bool busy;
  final VoidCallback onMerge;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Column(
        children: [
          ListTile(
            leading: const LucideIcon(Lucide.receipt),
            title: const Text('كشف حساب'),
            trailing: const LucideIcon(Lucide.chevronLeft),
            onTap: () => context.push('/people/${person.id}/statement'),
          ),
          ListTile(
            leading: const LucideIcon(Lucide.edit),
            title: const Text('تعديل البيانات'),
            onTap: () => showPersonSheet(context, person),
          ),
          ListTile(
            enabled: !busy,
            leading: const LucideIcon(Lucide.link),
            title: const Text('ضمّه لشخص تاني'),
            onTap: onMerge,
          ),
          ListTile(
            enabled: !busy,
            leading: const LucideIcon(
              Lucide.trash,
              color: NasehColors.danger500,
            ),
            title: Text(
              'امسح',
              style: NasehTextStyles.body.copyWith(
                color: NasehColors.danger500,
              ),
            ),
            onTap: onDelete,
          ),
        ],
      ),
    );
  }
}
