import '../../finance/presentation/localized_field_label.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/goal_models.dart';
import '../../finance/presentation/correction_parts.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/goal_form.dart';
import '../../../core/localization/app_language.dart';

const _noAccount = AccountChoice(id: '', name: 'من غير حساب', currency: '');

/// Opens the sheet that puts money into [goal], or takes it out when
/// [type] is a withdrawal. Completes with true once it was saved.
Future<bool?> showContributionSheet(
  BuildContext context,
  Goal goal,
  ContributionType type, {
  DateTime Function() clock = DateTime.now,
  GoalContribution? editing,
}) => showModalBottomSheet<bool>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) =>
      ContributionSheet(goal: goal, type: type, clock: clock, editing: editing),
);

class ContributionSheet extends ConsumerStatefulWidget {
  const ContributionSheet({
    super.key,
    required this.goal,
    required this.type,
    this.clock = DateTime.now,
    this.editing,
  });

  final Goal goal;
  final ContributionType type;

  /// The recorded movement being corrected; null when adding one.
  final GoalContribution? editing;
  final DateTime Function() clock;

  @override
  ConsumerState<ContributionSheet> createState() => _ContributionSheetState();
}

class _ContributionSheetState extends ConsumerState<ContributionSheet> {
  final _amount = TextEditingController();
  final _note = TextEditingController();
  late ContributionForm _form;
  String? _amountError;
  String? _serverError;
  bool _saving = false;

  bool get _deposit => widget.type == ContributionType.deposit;

  @override
  void initState() {
    super.initState();
    final editing = widget.editing;
    _form = editing == null
        ? ContributionForm(type: widget.type, date: widget.clock())
        : ContributionForm(
            type: widget.type,
            accountId: editing.account?.id ?? '',
            date: editing.occurredAt.toLocal(),
          );
    if (editing != null) {
      _amount.text = toInputText(editing.amount);
      _note.text = editing.note ?? '';
    }
  }

  @override
  void dispose() {
    _amount.dispose();
    _note.dispose();
    super.dispose();
  }

  ContributionForm _snapshot() =>
      _form.copyWith(amount: _amount.text, note: _note.text);

  Future<void> _pickDate() async {
    final today = DateUtils.dateOnly(widget.clock());
    final picked = await showDatePicker(
      context: context,
      initialDate: _form.date,
      firstDate: DateTime(today.year - 20),
      lastDate: today,
    );
    if (picked == null || !mounted) return;
    final now = widget.clock();
    final original = widget.editing?.occurredAt.toLocal();
    final date = original != null
        ? movedDate(original, picked, now)
        : DateUtils.isSameDay(picked, now)
        ? now
        : DateTime(picked.year, picked.month, picked.day, 12);
    setState(() => _form = _snapshot().copyWith(date: date));
  }

  Future<void> _submit() async {
    final form = _snapshot();
    final error = validateContribution(form);
    setState(() {
      _form = form;
      _amountError = error;
      _serverError = null;
    });
    if (error != null) return;

    setState(() => _saving = true);
    final navigator = Navigator.of(context);
    try {
      final actions = ref.read(financeActionsProvider);
      final editing = widget.editing;
      if (editing == null) {
        await actions.addGoalContribution(
          widget.goal.id,
          toContributionBody(form),
        );
      } else {
        final changes = contributionChanges(form, editing);
        if (changes.isNotEmpty) {
          await actions.updateGoalContribution(
            widget.goal.id,
            editing.id,
            changes,
          );
        }
      }
      navigator.pop(true);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = correctionMessage(error);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider);
    final loaded = accounts.value;
    final goal = widget.goal;
    final editing = widget.editing;
    final original = editing?.account;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SheetHeader(
              title: editing != null
                  ? _deposit
                        ? tr('تعديل الإيداع', 'Edit deposit')
                        : tr('تعديل السحب', 'Edit withdrawal')
                  : _deposit
                  ? tr('ضيف فلوس', 'Add money')
                  : tr('اسحب من الهدف', 'Withdraw from goal'),
              subtitle: _deposit
                  ? goal.name
                  : tr(
                      '\u2068${goal.name}\u2069 · فيه ${formatMoney(goal.savedAmount)}',
                      '\u2068${goal.name}\u2069 · has ${formatMoney(goal.savedAmount)}',
                    ),
              padding: const EdgeInsets.only(bottom: 16),
              onClose: () => Navigator.pop(context),
            ),
            LabeledField(
              label: 'المبلغ',
              controller: _amount,
              number: true,
              suffix: currencyLabel('EGP'),
              error: _amountError,
            ),
            const SizedBox(height: 16),
            if (loaded == null)
              AsyncBody(
                error: accounts.hasError ? errorMessage(accounts.error!) : null,
                onRetry: () => ref.invalidate(accountsProvider),
              )
            else
              AccountDropdown(
                label: _deposit
                    ? tr('جاية من حساب (اختياري)', 'From account (optional)')
                    : tr('راجعة لحساب (اختياري)', 'To account (optional)'),
                hint: storedName(_noAccount.name),
                selectedId: _form.accountId,
                error: null,
                choices: [
                  _noAccount,
                  if (original != null &&
                      loaded.accounts.every((a) => a.id != original.id))
                    AccountChoice(
                      id: original.id,
                      name: original.name,
                      currency: original.currency,
                    ),
                  for (final account in loaded.accounts)
                    AccountChoice(
                      id: account.id,
                      name: account.name,
                      currency: account.currency,
                    ),
                ],
                onChanged: (id) =>
                    setState(() => _form = _snapshot().copyWith(accountId: id)),
              ),
            const SizedBox(height: 16),
            const LocalizedFieldLabel('التاريخ'),
            InkWell(
              onTap: _pickDate,
              borderRadius: BorderRadius.circular(NasehRadius.sm),
              child: InputDecorator(
                decoration: const InputDecoration(
                  suffixIcon: FieldIcon(Lucide.calendar),
                ),
                child: Text(
                  formatPattern('EEEE d MMMM y', _form.date),
                  style: NasehTextStyles.body,
                ),
              ),
            ),
            const SizedBox(height: 16),
            LabeledField(
              label: 'ملاحظة (اختياري)',
              controller: _note,
              maxLength: 200,
            ),
            if (editing != null) const OfflineEditNote(),
            ErrorText(_serverError),
            const SizedBox(height: 20),
            SubmitButton(
              label: editing != null
                  ? tr('احفظ التعديل', 'Save changes')
                  : _deposit
                  ? tr('ضيف', 'Add')
                  : tr('اسحب', 'Withdraw'),
              loading: _saving,
              onPressed: _submit,
            ),
          ],
        ),
      ),
    );
  }
}
