import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../capture/data/capture_models.dart';
import '../../capture/presentation/capture_flow.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_sheet.dart';
import 'refund_sheet.dart';
import 'transaction_facts.dart';

class TransactionDetailScreen extends ConsumerStatefulWidget {
  const TransactionDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<TransactionDetailScreen> createState() =>
      _TransactionDetailScreenState();
}

class _TransactionDetailScreenState
    extends ConsumerState<TransactionDetailScreen> {
  bool _deleting = false;
  String? _error;

  Future<void> _confirmDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const NasehText('تمسح العملية؟'),
        content: const NasehText('العملية هتتمسح ورصيد الحساب هيتعدّل.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
            child: const NasehText('أكيد، امسحها'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    setState(() {
      _deleting = true;
      _error = null;
    });
    try {
      await ref.read(financeActionsProvider).deleteTransaction(widget.id);
      if (mounted) context.pop();
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _deleting = false;
          _error = error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(transactionProvider(widget.id));
    final transaction = async.value;

    return Scaffold(
      appBar: NasehAppBar(
        title: 'تفاصيل العملية',
        action: transaction == null || transaction.isDebt
            ? null
            : NasehIconButton(
                icon: Lucide.edit,
                tooltip: 'تعديل',
                onPressed: () => showRecordSheet(context, editing: transaction),
              ),
      ),
      body: transaction == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(transactionProvider(widget.id)),
            )
          : Column(
              children: [
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                    children: [
                      _Header(transaction: transaction),
                      const SizedBox(height: 16),
                      TransactionFacts(transaction: transaction),
                      const SizedBox(height: 16),
                      const _OriginalMessage(),
                      ErrorText(_error),
                    ],
                  ),
                ),
                SafeArea(
                  top: false,
                  minimum: const EdgeInsets.only(bottom: 34),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    child: _Actions(
                      transaction: transaction,
                      deleting: _deleting,
                      onDelete: _confirmDelete,
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.transaction});

  final Transaction transaction;

  @override
  Widget build(BuildContext context) {
    final amount = transaction.signedAmount();
    final color = switch (transaction.type) {
      TransactionType.transfer => NasehPalette.of(context).muted,
      _ when amount > 0 => NasehColors.brand600,
      _ => NasehPalette.of(context).ink,
    };
    return Column(
      spacing: 16,
      children: [
        transactionBadge(transaction, size: 64),
        Text(
          transactionTitle(transaction),
          textAlign: TextAlign.center,
          style: NasehType.h2,
        ),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            spacing: 8,
            children: [
              Text(
                formatSigned(amount),
                textDirection: TextDirection.ltr,
                style: NasehType.display.copyWith(color: color),
              ),
              Text(
                currencyLabel(transaction.currency),
                style: NasehType.h3.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Holds the place of the bank message until capture arrives.
class _OriginalMessage extends StatelessWidget {
  const _OriginalMessage();

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return NasehCard(
      radius: NasehShape.tile,
      color: NasehPalette.of(context).soft,
      bordered: false,
      padding: const EdgeInsets.all(14),
      onTap: () => openCapture(context, CaptureSource.sms),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 6,
        children: [
          Row(
            spacing: 6,
            children: [
              LucideIcon(
                Lucide.sms,
                size: 16,
                color: NasehPalette.of(context).muted,
              ),
              NasehText(
                'الرسالة الأصلية',
                style: NasehType.captionMedium.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
          NasehText(
            'نص الرسالة مش بيتحفظ مع العملية. تقدر تراجع رسايل البنك وتسجّل منها.',
            style: muted,
          ),
        ],
      ),
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.transaction,
    required this.deleting,
    required this.onDelete,
  });

  final Transaction transaction;
  final bool deleting;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final debt = transaction.debt;
    if (transaction.isDebt) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        spacing: 12,
        children: [
          NasehText(
            'العملية دي تبع دين، عدّلها من الديون.',
            textAlign: TextAlign.center,
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          if (debt != null)
            NasehButton(
              label: 'افتح الدين',
              variant: NasehButtonVariant.brand,
              icon: Lucide.externalLink,
              onPressed: () => context.push('/debts/${debt.id}'),
            ),
        ],
      );
    }
    final buttons = [
      if (transaction.type == TransactionType.expense)
        NasehButton(
          label: 'قسّمها',
          variant: NasehButtonVariant.secondary,
          size: NasehButtonSize.medium,
          icon: Lucide.users,
          onPressed: () => context.push('/splits/new'),
        ),
      if (transaction.canRefund)
        NasehButton(
          label: 'استرجاع',
          variant: NasehButtonVariant.secondary,
          size: NasehButtonSize.medium,
          icon: Lucide.repeat,
          onPressed: () => showRefundSheet(context, transaction),
        ),
      NasehButton(
        label: 'امسح',
        variant: NasehButtonVariant.danger,
        size: NasehButtonSize.medium,
        icon: Lucide.trash,
        loading: deleting,
        onPressed: onDelete,
      ),
    ];
    return Row(
      spacing: 10,
      children: [for (final button in buttons) Expanded(child: button)],
    );
  }
}
