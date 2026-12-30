import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../waitlist/application/launch_provider.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'alert_sheet.dart';
import 'distribution_dialog.dart';
import 'form_sheet.dart';
import 'holding_form_sheet.dart';
import 'trade_sheet.dart';
import 'wealth_style.dart';
import 'wealth_widgets.dart';
import 'yield_facts.dart';
import '../../../core/localization/app_language.dart';

/// The details of one holding, its trades, and what can be done with it.
Future<void> showHoldingSheet(BuildContext context, String id) =>
    showFormSheet<void>(context, (_) => HoldingSheet(id: id));

class HoldingSheet extends ConsumerWidget {
  const HoldingSheet({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(holdingDetailProvider(id));
    final detail = async.value;
    if (detail == null) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SheetHeader(title: 'الأصل', onClose: () => Navigator.pop(context)),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
            child: AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(holdingDetailProvider(id)),
            ),
          ),
        ],
      );
    }
    final holding = detail.holding;
    return Column(
      children: [
        SheetHeader(
          title: holdingTitle(holding),
          subtitle: holdingSubtitle(holding),
          onClose: () => Navigator.pop(context),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
            children: [
              _Figures(holding: holding),
              if (holding.kind == HoldingKind.crypto) ...[
                const SizedBox(height: 8),
                const PriceSourceNote.crypto(),
              ],
              if (holding.yieldProduct case final product?) ...[
                const SizedBox(height: 14),
                YieldProductFacts(product: product, holding: holding),
              ],
              if (holding.certificate != null) ...[
                const SizedBox(height: 14),
                _CertificateFacts(holding: holding),
                if (holding.redemption case final redemption?) ...[
                  DetailRow(
                    icon: Lucide.cash,
                    label: 'أصل المبلغ المسترد',
                    value: formatMoney(redemption.amount),
                  ),
                  DetailRow(
                    icon: Lucide.arrowDown,
                    label: 'خسارة أصل الشهادة',
                    value: formatMoney(redemption.principalLoss),
                  ),
                ],
              ],
              if (holding.note != null && holding.note!.isNotEmpty) ...[
                const SizedBox(height: 14),
                Text(
                  holding.note!,
                  style: NasehType.body.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
              const SizedBox(height: 16),
              _Actions(holding: holding),
              if (detail.yields != null &&
                  (holding.kind == HoldingKind.stock ||
                      holding.kind == HoldingKind.fund ||
                      holding.kind == HoldingKind.certificate)) ...[
                const SizedBox(height: 12),
                if (!holding.closed || holding.redemption != null)
                  NasehButton(
                    label: 'تسجيل عائد فعلي',
                    variant: NasehButtonVariant.secondary,
                    onPressed: () => showDistributionDialog(context, holding),
                  ),
                if (holding.kind == HoldingKind.certificate && !holding.closed)
                  NasehButton(
                    label: 'استرداد أصل الشهادة',
                    variant: NasehButtonVariant.secondary,
                    onPressed: () =>
                        showDistributionDialog(context, holding, redeem: true),
                  ),
                if (detail.yields!.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  const NasehText('العوائد المسجلة'),
                  for (final distribution in detail.yields!)
                    ListTile(
                      title: Text(formatMoney(distribution.amount)),
                      subtitle: NasehText(
                        distribution.reinvested
                            ? tr('إعادة الاستثمار', 'Reinvest')
                            : tr('عائد نقدي', 'Cash distribution'),
                      ),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            icon: const LucideIcon(Lucide.edit),
                            tooltip: nasehTranslate(context, 'تعديل'),
                            onPressed: () => showDistributionDialog(
                              context,
                              holding,
                              editing: distribution,
                            ),
                          ),
                          IconButton(
                            icon: const LucideIcon(Lucide.trash),
                            tooltip: nasehTranslate(context, 'مسح'),
                            onPressed: () => showDistributionDialog(
                              context,
                              holding,
                              editing: distribution,
                              voided: true,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ],
              if (detail.trades.isNotEmpty) ...[
                const SizedBox(height: 20),
                NasehText('العمليات', style: NasehType.h3),
                const SizedBox(height: 6),
                RowsPanel(
                  children: [
                    for (final trade in detail.trades)
                      _TradeRow(trade: trade, holding: holding),
                  ],
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _Figures extends StatelessWidget {
  const _Figures({required this.holding});

  final Holding holding;

  @override
  Widget build(BuildContext context) {
    final profit = holding.profit;
    final cost = holding.costBasis;
    return RowsPanel(
      children: [
        DetailRow(
          icon: Lucide.coin,
          label: 'قيمته دلوقتي',
          value: formatMoney(holding.value),
        ),
        if (cost != null)
          DetailRow(
            icon: Lucide.cash,
            label: 'اتدفع فيه',
            value: formatMoney(cost),
          ),
        if (profit != null)
          DetailRow(
            icon: Lucide.trend,
            label: profit < 0 ? 'الخسارة' : 'الربح',
            value:
                '${tr('${formatSigned(profit)} ج.م', '${formatSigned(profit)} EGP')}'
                '${holding.profitBp == null ? '' : ' (${signedBp(holding.profitBp!)})'}',
            valueColor: profit < 0
                ? context.tone(NasehColors.danger500)
                : context.tone(NasehColors.brand600),
          ),
        if (holding.realizedProfit != 0)
          DetailRow(
            icon: Lucide.check,
            label: holding.realizedProfit < 0
                ? 'خسارة اتحققت من البيع'
                : 'ربح اتحقق من البيع',
            value: tr(
              '${formatSigned(holding.realizedProfit)} ج.م',
              '${formatSigned(holding.realizedProfit)} EGP',
            ),
            valueColor: holding.realizedProfit < 0
                ? context.tone(NasehColors.danger500)
                : context.tone(NasehColors.brand600),
          ),
        if (priceNote(holding) != null)
          DetailRow(
            icon: Lucide.clock,
            label: 'السعر',
            value: priceNote(holding)!,
            valueColor: context.tone(NasehColors.warning700),
          ),
      ],
    );
  }
}

class _CertificateFacts extends StatelessWidget {
  const _CertificateFacts({required this.holding});

  final Holding holding;

  @override
  Widget build(BuildContext context) {
    final certificate = holding.certificate!;
    final frequency = certificate.payoutFrequency;
    final payout = certificate.payoutAmount;
    final next = certificate.nextPayoutDate;
    return RowsPanel(
      children: [
        DetailRow(
          icon: Lucide.pie,
          label: 'العائد السنوي',
          value: '${formatBp(certificate.annualRateBp)}%',
        ),
        DetailRow(
          icon: Lucide.calendar,
          label: 'بتستحق',
          value: formatDate(certificate.endDate),
        ),
        if (frequency != null)
          DetailRow(
            icon: Lucide.repeat,
            label: 'العائد بيتصرف',
            value: nasehTranslate(context, payoutLabels[frequency]!),
          ),
        YieldHandlingRow(holding: holding),
        if (payout != null)
          DetailRow(
            icon: Lucide.cash,
            label: 'كل دفعة',
            value: formatMoney(payout),
          ),
        if (next != null)
          DetailRow(
            icon: Lucide.clock,
            label: 'الدفعة الجاية',
            value: formatDate(next),
          ),
        DetailRow(
          icon: Lucide.trend,
          label: 'عائد اتجمّع لحد دلوقتي',
          value: formatMoney(certificate.accruedInterest),
        ),
      ],
    );
  }
}

class _TradeRow extends StatelessWidget {
  const _TradeRow({required this.trade, required this.holding});

  final Trade trade;
  final Holding holding;

  @override
  Widget build(BuildContext context) {
    final buy = trade.type == TradeType.buy;
    final unit = holding.kind == HoldingKind.gold
        ? (holding.isPound ? tr('جنيه', 'gold pounds') : tr('جرام', 'g'))
        : holding.kind == HoldingKind.stock
        ? tr('سهم', 'shares')
        : holding.symbol ?? '';
    final realized = trade.realizedProfit;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        spacing: 12,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${buy ? tr('شراء', 'Buy') : tr('بيع', 'Sell')} ${plainQuantity(trade.quantity)} $unit',
                  style: NasehType.bodyStrong,
                ),
                Text(
                  [
                    formatDate(trade.occurredAt),
                    if (realized != null)
                      realized < 0
                          ? tr(
                              'خسارة ${formatAmount(-realized)}',
                              'Loss ${formatAmount(-realized)}',
                            )
                          : tr(
                              'ربح ${formatAmount(realized)}',
                              'Profit ${formatAmount(realized)}',
                            ),
                  ].join(' · '),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          Text(
            formatAmount(trade.amount),
            textDirection: TextDirection.ltr,
            style: NasehType.bodyStrong,
          ),
        ],
      ),
    );
  }
}

class _Actions extends ConsumerWidget {
  const _Actions({required this.holding});

  final Holding holding;

  Future<void> _toggleClosed(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      await ref.read(wealthActionsProvider).updateHolding(holding.id, {
        'closed': !holding.closed,
      });
    } on ApiException catch (error) {
      showErrorSnack(messenger, router, error);
    }
  }

  Future<void> _delete(BuildContext context, WidgetRef ref) async {
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    final confirmed = await showNasehConfirm(
      context,
      title: 'تمسح الأصل ده؟',
      message: 'هيتمسح هو وكل عملياته، وصافي ثروتك هيتحسب من غيره.',
      confirmLabel: 'امسح',
    );
    if (!confirmed) return;
    try {
      await ref.read(wealthActionsProvider).deleteHolding(holding.id);
      navigator.pop();
    } on ApiException catch (error) {
      showErrorSnack(messenger, router, error);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final kind = holding.kind;
    final stocksOpen = ref.watch(stocksOpenProvider).value ?? false;
    final canClose =
        (kind == HoldingKind.certificate || kind.isManual) &&
        holding.redemption == null;
    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: [
        if (kind.isTraded && !holding.closed) ...[
          _action(
            'شراء',
            Lucide.plus,
            () => showTradeSheet(context, holding, TradeType.buy),
          ),
          _action(
            'بيع',
            Lucide.arrowDown,
            () => showTradeSheet(context, holding, TradeType.sell),
          ),
        ],
        if (!holding.closed)
          _action(
            'تعديل',
            Lucide.edit,
            () => showHoldingFormSheet(context, editing: holding),
          ),
        if (kind != HoldingKind.certificate &&
            !kind.isManual &&
            (kind != HoldingKind.stock || stocksOpen) &&
            holding.symbol != null &&
            !holding.closed)
          _action(
            'تنبيه سعر',
            Lucide.bell,
            () => showAlertSheet(
              context,
              kind: kind == HoldingKind.stock
                  ? PriceKind.stock
                  : PriceKind.crypto,
              symbol: holding.symbol,
            ),
          ),
        if (canClose)
          _action(
            holding.closed ? tr('افتحه تاني', 'Reopen') : tr('اقفله', 'Close'),
            holding.closed ? Lucide.archiveRestore : Lucide.archive,
            () => _toggleClosed(context, ref),
          ),
        if (holding.redemption == null)
          _action(
            'مسح',
            Lucide.trash,
            () => _delete(context, ref),
            variant: NasehButtonVariant.danger,
          ),
      ],
    );
  }

  Widget _action(
    String label,
    LucideIconData icon,
    VoidCallback onPressed, {
    NasehButtonVariant variant = NasehButtonVariant.secondary,
  }) => NasehButton(
    label: label,
    icon: icon,
    size: NasehButtonSize.medium,
    variant: variant,
    expand: false,
    onPressed: onPressed,
  );
}
