import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_toggle.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../record/presentation/account_picker.dart';
import '../../record/presentation/record_fields.dart';
import '../../record/presentation/transfer_parts.dart';
import '../../capture/data/capture_models.dart';
import '../../capture/presentation/capture_flow.dart';
import '../application/due_label.dart';
import '../application/recurring_form.dart';
import 'recurring_pickers.dart';
import 'recurring_style.dart';
import '../../../core/format/format.dart';

const _dateRange = Duration(days: 365 * 10);
const _noAccount = AccountChoice(id: '', name: 'مش محدد', currency: '');

Map<RecurringFrequency, String> get _periodLabels => {
  RecurringFrequency.weekly: tr('أسبوع', 'Week'),
  RecurringFrequency.monthly: tr('شهر', 'Month'),
  RecurringFrequency.quarterly: tr('3 شهور', '3 months'),
  RecurringFrequency.yearly: tr('سنة', 'Year'),
};

/// The layout of the add and edit page; the screen owns the state.
class RecurringFormFields extends ConsumerWidget {
  const RecurringFormFields({
    super.key,
    required this.form,
    required this.name,
    required this.amount,
    required this.total,
    required this.errors,
    required this.serverError,
    required this.saving,
    required this.editing,
    required this.accounts,
    required this.categories,
    required this.onChange,
    required this.onSubmit,
  });

  final RecurringForm form;
  final TextEditingController name;
  final TextEditingController amount;
  final TextEditingController total;
  final RecurringErrors errors;
  final String? serverError;
  final bool saving;
  final Recurring? editing;
  final List<Account> accounts;
  final List<Category> categories;
  final void Function(RecurringForm Function(RecurringForm form)) onChange;
  final VoidCallback onSubmit;

  Account? get _account =>
      accounts.where((account) => account.id == form.accountId).firstOrNull;

  String get _accountValue {
    final account = _account;
    if (account != null) {
      final last4 = account.last4;
      return last4 == null
          ? account.name
          : joinDetails([account.name, maskedNumber(last4)]);
    }
    // An archived account is not in the list but may still be the payer.
    final current = editing?.account;
    return current != null && current.id == form.accountId
        ? current.name
        : storedName(_noAccount.name);
  }

  String get _categoryValue =>
      categories
          .where((category) => category.id == form.categoryId)
          .firstOrNull
          ?.ref
          .name ??
      tr('من غير فئة', 'No category');

  String get _dueValue {
    final date = form.nextDueDate;
    return switch (form.frequency) {
      RecurringFrequency.weekly => tr(
        'كل ${formatPattern('EEEE', date)}',
        'Every ${formatPattern('EEEE', date)}',
      ),
      RecurringFrequency.monthly => tr(
        '${date.day} من كل شهر',
        'Day ${date.day} of each month',
      ),
      RecurringFrequency.quarterly ||
      RecurringFrequency.yearly => formatPattern('d MMMM y', date),
    };
  }

  String get _reminderLabel {
    final days = form.remindDaysBefore;
    if (days == 0) {
      return tr('فكّرني يوم الدفع', 'Remind me on the payment day');
    }
    return tr(
      'فكّرني قبلها ${days <= 2 ? 'ب' : 'بـ'}${dayCount(days)}',
      'Remind me ${dayCount(days)} before',
    );
  }

  Future<void> _pickDate(BuildContext context) async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final current = form.nextDueDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: current.isBefore(today) ? current : today,
      lastDate: today.add(_dateRange),
    );
    if (picked != null) {
      onChange((form) => form.copyWith(nextDueDate: picked));
    }
  }

  Future<void> _pickAccount(BuildContext context) async {
    final id = await showAccountPicker(
      context,
      title: 'بتتدفع من',
      choices: [
        _noAccount,
        for (final account in accounts)
          AccountChoice(
            id: account.id,
            name: account.name,
            currency: account.currency,
          ),
      ],
      selectedId: form.accountId,
    );
    if (id != null) onChange((form) => form.copyWith(accountId: id));
  }

  Future<void> _pickCategory(BuildContext context) async {
    final id = await showCategorySheet(
      context,
      categories: [
        for (final category in categories)
          if (category.kind == CategoryKind.expense &&
              (!category.archived || category.id == form.categoryId))
            category,
      ],
      selectedId: form.categoryId,
    );
    if (id == null) return;
    onChange(
      (form) => form.copyWith(categoryId: id == form.categoryId ? '' : id),
    );
  }

  Future<void> _pickReminder(BuildContext context) async {
    final days = await showReminderSheet(
      context,
      selected: form.remindDaysBefore,
    );
    if (days != null) {
      onChange((form) => form.copyWith(remindDaysBefore: days));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
            children: [
              if (editing == null) ...[
                NasehSegments<RecurringKind>(
                  options: recurringKindLabels,
                  selected: form.kind,
                  onSelected: (kind) =>
                      onChange((form) => form.copyWith(kind: kind)),
                ),
                const SizedBox(height: 14),
              ],
              ..._textFields(),
              const SizedBox(height: 14),
              NasehText('بيتكرر كل', style: NasehType.captionMedium),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final frequency in RecurringFrequency.values)
                    NasehChip(
                      label: _periodLabels[frequency]!,
                      selected: form.frequency == frequency,
                      onTap: () => onChange(
                        (form) => form.copyWith(frequency: frequency),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 14),
              _schedulePanel(context),
              const SizedBox(height: 14),
              NasehCard(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: DetailRow(
                  icon: Lucide.tag,
                  label: 'الفئة',
                  value: _categoryValue,
                  onTap: () => _pickCategory(context),
                ),
              ),
              ErrorText(serverError),
            ],
          ),
        ),
        SafeArea(
          top: false,
          minimum: const EdgeInsets.only(bottom: 34),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: NasehButton(
              label: editing == null
                  ? tr('احفظ الالتزام', 'Save recurring bill')
                  : tr('احفظ', 'Save'),
              icon: Lucide.check,
              loading: saving,
              onPressed: onSubmit,
            ),
          ),
        ),
      ],
    );
  }

  List<Widget> _textFields() {
    return [
      NasehText('الاسم', style: NasehType.captionMedium),
      const SizedBox(height: 8),
      TextField(
        controller: name,
        style: NasehType.bodyStrong,
        maxLength: 60,
        decoration: InputDecoration(
          hintText: 'Netflix',
          counterText: '',
          errorText: errors[RecurringField.name],
          prefixIcon: const Padding(
            padding: EdgeInsetsDirectional.only(start: 16, end: 10),
            child: LucideIcon(Lucide.tag, size: 20),
          ),
          prefixIconConstraints: const BoxConstraints(),
        ),
      ),
      const SizedBox(height: 14),
      TransferField(
        label: form.isInstallment
            ? tr('قيمة القسط', 'Installment amount')
            : tr('المبلغ', 'Amount'),
        controller: amount,
        currency: 'EGP',
        error: errors[RecurringField.amount],
      ),
      if (form.isInstallment) ...[
        const SizedBox(height: 14),
        LabeledField(
          label: 'عدد الأقساط',
          controller: total,
          number: true,
          hint: 'مثلاً: 12',
          error: errors[RecurringField.totalInstallments],
        ),
      ],
    ];
  }

  Widget _schedulePanel(BuildContext context) {
    return NasehCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      child: Column(
        children: [
          DetailRow(
            icon: Lucide.calendar,
            label: 'يوم الدفع',
            value: _dueValue,
            onTap: () => _pickDate(context),
          ),
          DetailRow(
            icon: Lucide.bank,
            label: 'يدفع من',
            value: _accountValue,
            onTap: () => _pickAccount(context),
          ),
          _SwitchRow(
            icon: Lucide.bell,
            label: _reminderLabel,
            value: form.remindDaysBefore > 0,
            onTap: () => _pickReminder(context),
            onChanged: (on) => onChange(
              (form) =>
                  form.copyWith(remindDaysBefore: on ? defaultRemindDays : 0),
            ),
          ),
          DetailRow(
            icon: Lucide.sms,
            label: 'رسايل البنك',
            value: 'راجعها وسجّل منها',
            onTap: () => openCapture(context, CaptureSource.sms),
          ),
        ],
      ),
    );
  }
}

class _SwitchRow extends StatelessWidget {
  const _SwitchRow({
    required this.icon,
    required this.label,
    required this.value,
    required this.onChanged,
    this.onTap,
  });

  final LucideIconData icon;
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  /// Set when the label opens a finer choice.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 13),
      child: Row(
        spacing: 10,
        children: [
          LucideIcon(icon, size: 18, color: NasehPalette.of(context).subtle),
          Expanded(
            child: InkWell(
              onTap: onTap,
              child: NasehText(label, style: NasehType.body),
            ),
          ),
          NasehToggle(value: value, onChanged: onChanged),
        ],
      ),
    );
  }
}
