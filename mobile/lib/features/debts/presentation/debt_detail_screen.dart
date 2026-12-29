import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_payment_sheet.dart';
import 'debt_sheet.dart';
import 'debt_style.dart';
import 'debt_widgets.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/format/format.dart';

class DebtDetailScreen extends ConsumerStatefulWidget {
  const DebtDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<DebtDetailScreen> createState() => _DebtDetailScreenState();
}

class _DebtDetailScreenState extends ConsumerState<DebtDetailScreen> {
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

  Future<bool> _confirm(String title, String message, String action) async {
    final confirmed = await showNasehConfirm(
      context,
      title: title,
      message: message,
      confirmLabel: action,
    );
    return confirmed == true && mounted;
  }

  Future<void> _record(Debt debt) async {
    final messenger = ScaffoldMessenger.of(context);
    final saved = await showDebtPaymentSheet(context, debt);
    if (saved == true) {
      messenger.showSnackBar(
        const SnackBar(content: NasehText('اتسجّل السداد.')),
      );
    }
  }

  Future<void> _deletePayment(DebtPayment payment) async {
    final confirmed = await _confirm(
      'تمسح السداد ده؟',
      'المبلغ هيرجع للدين، ورصيد الحساب هيتعدّل.',
      'امسحه',
    );
    if (!confirmed || !mounted) return;
    await _run((actions) => actions.deleteDebtPayment(widget.id, payment.id));
  }

  Future<void> _deleteDebt(Debt debt) async {
    final confirmed = await _confirm(
      'تمسح الدين ده؟',
      'الدين وسداداته وعملياته هيتمسحوا.',
      'امسحه',
    );
    if (!confirmed || !mounted) return;
    final router = GoRouter.of(context);
    await _run((actions) async {
      await actions.deleteDebt(debt.id);
      router.pop();
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(debtDetailProvider(widget.id));
    final detail = async.value;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(debtDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Summary(debt: detail.debt),
                const SizedBox(height: 16),
                if (!detail.debt.isSettled)
                  NasehButton(
                    label: 'سجّل سداد',
                    icon: Lucide.check,
                    onPressed: _busy ? null : () => _record(detail.debt),
                  ),
                ErrorText(_error),
                const SizedBox(height: 16),
                _Payments(
                  payments: detail.payments,
                  currency: detail.debt.currency,
                  onDelete: _deletePayment,
                ),
                const SizedBox(height: 16),
                Card(
                  child: Column(
                    children: [
                      ListTile(
                        leading: const LucideIcon(Lucide.edit),
                        title: const NasehText('تعديل الدين'),
                        onTap: () =>
                            showDebtSheet(context, editing: detail.debt),
                      ),
                      ListTile(
                        enabled: !_busy,
                        leading: LucideIcon(
                          Lucide.trash,
                          color: context.tone(NasehColors.danger500),
                        ),
                        title: NasehText(
                          'امسح',
                          style: NasehTextStyles.body.copyWith(
                            color: context.tone(NasehColors.danger500),
                          ),
                        ),
                        onTap: () => _deleteDebt(detail.debt),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.debt});

  final Debt debt;

  @override
  Widget build(BuildContext context) {
    final color = context.tone(debtDirectionColor(debt.direction));
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InkWell(
              onTap: () => context.push('/people/${debt.person.id}'),
              borderRadius: BorderRadius.circular(NasehRadius.sm),
              child: Row(
                children: [
                  PersonAvatar(name: debt.person.name, size: 48),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(debt.person.name, style: NasehTextStyles.h2),
                        Text(
                          joinDetails([
                            debtDirectionLabels[debt.direction]!,
                            debt.title,
                          ]),
                          style: NasehTextStyles.caption.copyWith(color: color),
                        ),
                      ],
                    ),
                  ),
                  DebtStatusPill(status: debt.status),
                ],
              ),
            ),
            const SizedBox(height: 20),
            const QuietText('الباقي'),
            MoneyText(
              debt.remaining,
              currency: debt.currency,
              style: NasehTextStyles.numberXl,
              color: debt.isSettled ? NasehPalette.of(context).subtle : color,
            ),
            const SizedBox(height: 16),
            ShareBar(share: debt.paidPercent.toDouble(), color: color),
            const SizedBox(height: 8),
            QuietText(
              '${tr('اتدفع ${formatMoney(debt.paid, currency: debt.currency)} ', 'Paid ${formatMoney(debt.paid, currency: debt.currency)} ')}'
              '${tr('من ${formatMoney(debt.amount, currency: debt.currency)}', 'of ${formatMoney(debt.amount, currency: debt.currency)}')}',
            ),
            const SizedBox(height: 16),
            FactRow(
              label: 'التاريخ',
              value: formatPattern('EEEE d MMMM y', debt.occurredAt.toLocal()),
            ),
            FactRow(
              label: 'الميعاد',
              value: debt.dueAt == null
                  ? tr('من غير ميعاد', 'No due date')
                  : '${formatPattern('EEEE d MMMM y', debt.dueAt!.toLocal())} · ${debtDueText(debt)}',
            ),
            if (debt.account != null)
              FactRow(label: 'الحساب', value: debt.account!.name),
            if (debt.groupName != null)
              FactRow(label: 'المجموعة', value: debt.groupName!),
            if (debt.note != null && debt.note!.isNotEmpty)
              FactRow(label: 'ملاحظة', value: debt.note!),
            FactRow(
              label: 'صافي الثروة',
              value: debt.includeInNetWorth
                  ? tr('محسوب', 'Included')
                  : tr('مش محسوب', 'Not included'),
            ),
          ],
        ),
      ),
    );
  }
}

class _Payments extends StatelessWidget {
  const _Payments({
    required this.payments,
    required this.currency,
    required this.onDelete,
  });

  final List<DebtPayment> payments;
  final String currency;
  final ValueChanged<DebtPayment> onDelete;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NasehText('السداد', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            if (payments.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: QuietText('لسه ما اتسدّدش حاجة.'),
              )
            else
              for (final payment in payments)
                _PaymentRow(
                  payment: payment,
                  currency: currency,
                  onDelete: () => onDelete(payment),
                ),
          ],
        ),
      ),
    );
  }
}

class _PaymentRow extends StatelessWidget {
  const _PaymentRow({
    required this.payment,
    required this.currency,
    required this.onDelete,
  });

  final DebtPayment payment;
  final String currency;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final transactionId = payment.transactionId;
    return Dismissible(
      key: ValueKey('payment-${payment.id}'),
      direction: DismissDirection.horizontal,
      confirmDismiss: (_) async {
        onDelete();
        return false;
      },
      background: const _SwipeBackground(),
      child: InkWell(
        onTap: transactionId == null
            ? null
            : () => context.push('/transactions/$transactionId'),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            children: [
              const LucideIcon(
                Lucide.tasks,
                size: 20,
                color: NasehColors.brand500,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      formatPattern('d MMM y', payment.occurredAt.toLocal()),
                      style: NasehTextStyles.bodyStrong,
                    ),
                    QuietText(
                      payment.account?.name ?? tr('من غير حساب', 'No account'),
                    ),
                  ],
                ),
              ),
              MoneyText(payment.amount, currency: currency),
              IconButton(
                tooltip: nasehTranslate(context, 'امسح السداد'),
                visualDensity: VisualDensity.compact,
                onPressed: onDelete,
                icon: LucideIcon(
                  Lucide.trash,
                  size: 20,
                  color: NasehPalette.of(context).subtle,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SwipeBackground extends StatelessWidget {
  const _SwipeBackground();

  @override
  Widget build(BuildContext context) => Container(
    alignment: AlignmentDirectional.centerEnd,
    padding: const EdgeInsets.symmetric(horizontal: 16),
    color: context.tone(NasehColors.danger50),
    child: LucideIcon(Lucide.trash, color: context.tone(NasehColors.danger500)),
  );
}
