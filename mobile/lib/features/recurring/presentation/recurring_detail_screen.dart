import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/status_pill.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/due_label.dart';
import 'pay_sheet.dart';
import 'recurring_form_screen.dart';
import 'recurring_style.dart';
import '../../../core/localization/app_language.dart';

final _day = DateFormat('EEEE d MMMM y', 'ar_EG');
final _shortDay = DateFormat('d MMM y', 'ar_EG');

class RecurringDetailScreen extends ConsumerStatefulWidget {
  const RecurringDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<RecurringDetailScreen> createState() =>
      _RecurringDetailScreenState();
}

class _RecurringDetailScreenState extends ConsumerState<RecurringDetailScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<Object?> Function(FinanceActions actions) action, {
    String? done,
  }) async {
    final messenger = ScaffoldMessenger.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
      if (done != null) messenger.showSnackBar(SnackBar(content: Text(done)));
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<void> _pay(Recurring item) async {
    final messenger = ScaffoldMessenger.of(context);
    final paid = await showPaySheet(context, item);
    if (paid == true) {
      messenger.showSnackBar(const SnackBar(content: NasehText('اتدفعت.')));
    }
  }

  Future<void> _delete(Recurring item) async {
    final confirmed = await showNasehConfirm(
      context,
      title: tr('تمسح ${item.name}؟', 'Delete ${item.name}?'),
      message: 'العمليات اللي اتسجلت قبل كده هتفضل زي ما هي.',
      confirmLabel: 'امسحها',
    );
    if (confirmed != true) return;
    await _run((actions) async {
      await actions.deleteRecurring(widget.id);
      if (mounted) context.pop();
      return null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(recurringDetailProvider(widget.id));
    final detail = async.value;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: detail == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(recurringDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Summary(item: detail.recurring),
                const SizedBox(height: 16),
                _PayActions(
                  item: detail.recurring,
                  busy: _busy,
                  onPay: () => _pay(detail.recurring),
                  onPaidOutside: () => _run(
                    (a) => a.markRecurringPaidOutside(widget.id),
                    done: tr('اتسجّلت إنها اتدفعت.', 'Marked as paid.'),
                  ),
                  onSkip: () => _run(
                    (a) => a.skipRecurring(widget.id),
                    done: tr('اتخطّينا الميعاد ده.', 'This date was skipped.'),
                  ),
                  onUndo: () => _run(
                    (a) => a.undoRecurring(widget.id),
                    done: tr(
                      'اتراجعت آخر حركة.',
                      'The last action was undone.',
                    ),
                  ),
                ),
                ErrorText(_error),
                const SizedBox(height: 16),
                _Occurrences(occurrences: detail.occurrences),
                const SizedBox(height: 16),
                _ManageActions(
                  item: detail.recurring,
                  busy: _busy,
                  onDelete: () => _delete(detail.recurring),
                ),
              ],
            ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.item});

  final Recurring item;

  @override
  Widget build(BuildContext context) {
    final color = recurringColor(item.status);
    final progress = item.installment;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                recurringBadge(item.kind),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(item.name, style: NasehTextStyles.h2),
                      Text(
                        '${recurringKindLabels[item.kind]!}'
                        ' · ${frequencyLabels[item.frequency]!}',
                        style: NasehTextStyles.caption.copyWith(
                          color: NasehPalette.of(context).muted,
                        ),
                      ),
                    ],
                  ),
                ),
                StatusPill(
                  label: recurringDueText(item),
                  color: color,
                  background: color.withValues(alpha: 0.12),
                ),
              ],
            ),
            const SizedBox(height: 20),
            MoneyText(
              item.amount,
              currency: item.currency,
              style: NasehTextStyles.numberXl,
            ),
            if (progress != null) ...[
              const SizedBox(height: 16),
              ShareBar(
                share: progress.progressPercent.toDouble(),
                color: NasehColors.brand500,
              ),
              const SizedBox(height: 8),
              Text(
                '${tr('اتدفع ${installmentProgressText(item)!} · ', 'Paid ${installmentProgressText(item)!} · ')}'
                '${tr('فاضل ${formatMoney(progress.remainingAmount, currency: item.currency)}', '${formatMoney(progress.remainingAmount, currency: item.currency)} left')}',
                style: NasehTextStyles.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
            const SizedBox(height: 16),
            _Fact(
              label: 'الاستحقاق الجاي',
              value: _day.format(item.nextDueDate),
            ),
            _Fact(
              label: 'بتتدفع من',
              value: item.account?.name ?? tr('مش محدد', 'Not specified'),
            ),
            if (item.category != null)
              _Fact(label: 'الفئة', value: item.category!.name),
            _Fact(
              label: 'التذكير',
              value: item.remindDaysBefore == 0
                  ? tr('يوم الاستحقاق', 'Due date')
                  : tr(
                      'قبلها بـ${dayCount(item.remindDaysBefore)}',
                      '${dayCount(item.remindDaysBefore)} before',
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Text(
            label,
            style: NasehTextStyles.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: NasehTextStyles.bodyStrong,
            ),
          ),
        ],
      ),
    );
  }
}

class _PayActions extends StatelessWidget {
  const _PayActions({
    required this.item,
    required this.busy,
    required this.onPay,
    required this.onPaidOutside,
    required this.onSkip,
    required this.onUndo,
  });

  final Recurring item;
  final bool busy;
  final VoidCallback onPay;
  final VoidCallback onPaidOutside;
  final VoidCallback onSkip;
  final VoidCallback onUndo;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (!item.finished) ...[
          NasehButton(
            label: 'ادفع',
            icon: Lucide.check,
            onPressed: busy ? null : onPay,
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: NasehButton(
                  label: 'اتدفع برّه',
                  variant: NasehButtonVariant.secondary,
                  onPressed: busy ? null : onPaidOutside,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: NasehButton(
                  label: 'مش مستحق',
                  variant: NasehButtonVariant.secondary,
                  onPressed: busy ? null : onSkip,
                ),
              ),
            ],
          ),
        ],
        if (item.lastOccurrence != null)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton.icon(
              onPressed: busy ? null : onUndo,
              icon: const LucideIcon(Lucide.undo),
              label: const NasehText('تراجع'),
            ),
          ),
      ],
    );
  }
}

class _Occurrences extends StatelessWidget {
  const _Occurrences({required this.occurrences});

  final List<RecurringOccurrence> occurrences;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NasehText('السجل', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            if (occurrences.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: NasehText(
                  'لسه ما اتدفعش حاجة.',
                  style: NasehTextStyles.body.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              )
            else
              for (final occurrence in occurrences)
                _OccurrenceRow(occurrence: occurrence),
          ],
        ),
      ),
    );
  }
}

class _OccurrenceRow extends StatelessWidget {
  const _OccurrenceRow({required this.occurrence});

  final RecurringOccurrence occurrence;

  @override
  Widget build(BuildContext context) {
    final skipped = occurrence.status == OccurrenceStatus.skipped;
    final transactionId = occurrence.transactionId;
    return InkWell(
      onTap: transactionId == null
          ? null
          : () => context.push('/transactions/$transactionId'),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          children: [
            LucideIcon(
              skipped ? Lucide.close : Lucide.tasks,
              size: 20,
              color: skipped
                  ? NasehPalette.of(context).subtle
                  : NasehColors.brand500,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    occurrenceLabels[occurrence.status]!,
                    style: NasehTextStyles.bodyStrong,
                  ),
                  Text(
                    _shortDay.format(occurrence.dueDate),
                    style: NasehTextStyles.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            if (!skipped) MoneyText(occurrence.amount),
          ],
        ),
      ),
    );
  }
}

class _ManageActions extends StatelessWidget {
  const _ManageActions({
    required this.item,
    required this.busy,
    required this.onDelete,
  });

  final Recurring item;
  final bool busy;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Column(
        children: [
          ListTile(
            leading: const LucideIcon(Lucide.edit),
            title: const NasehText('تعديل البيانات'),
            onTap: () => showRecurringForm(context, editing: item),
          ),
          ListTile(
            enabled: !busy,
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
            onTap: onDelete,
          ),
        ],
      ),
    );
  }
}
