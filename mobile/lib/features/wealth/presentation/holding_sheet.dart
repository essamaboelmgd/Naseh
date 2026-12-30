import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/routing/open_route.dart';
import '../../../core/widgets/detail_row.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../waitlist/application/launch_provider.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'alert_sheet.dart';
import 'distribution_dialog.dart';
import 'form_sheet.dart';
import 'holding_facts.dart';
import 'holding_form_sheet.dart';
import 'trade_row.dart';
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
              HoldingFigures(holding: holding),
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
                CertificateFacts(holding: holding),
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
                      TradeRow(
                        key: ValueKey(trade.id),
                        trade: trade,
                        holding: holding,
                      ),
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

class _Actions extends ConsumerStatefulWidget {
  const _Actions({required this.holding});

  final Holding holding;

  @override
  ConsumerState<_Actions> createState() => _ActionsState();
}

class _ActionsState extends ConsumerState<_Actions> {
  /// Shown in the sheet: a snack bar would sit behind it.
  ApiException? _error;

  Holding get holding => widget.holding;

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _error = null);
    try {
      await action();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error);
    }
  }

  Future<void> _toggleClosed() => _run(
    () => ref.read(wealthActionsProvider).updateHolding(holding.id, {
      'closed': !holding.closed,
    }),
  );

  Future<void> _delete() async {
    final navigator = Navigator.of(context);
    final confirmed = await showNasehConfirm(
      context,
      title: 'تمسح الأصل ده؟',
      message: 'هيتمسح هو وكل عملياته، وصافي ثروتك هيتحسب من غيره.',
      confirmLabel: 'امسح',
    );
    if (!confirmed || !mounted) return;
    await _run(() async {
      await ref.read(wealthActionsProvider).deleteHolding(holding.id);
      navigator.pop();
    });
  }

  @override
  Widget build(BuildContext context) {
    final kind = holding.kind;
    final stocksOpen = ref.watch(stocksOpenProvider).value ?? false;
    final canClose =
        (kind == HoldingKind.certificate || kind.isManual) &&
        holding.redemption == null;
    final buttons = Wrap(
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
            _toggleClosed,
          ),
        if (holding.redemption == null)
          _action(
            'مسح',
            Lucide.trash,
            _delete,
            variant: NasehButtonVariant.danger,
          ),
      ],
    );
    if (_error == null) return buttons;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        buttons,
        ErrorText(_error!.message),
        // Reopening can be over what the plan allows.
        if (_error!.isPlanLimit)
          TextButton(
            onPressed: () =>
                openRoute(GoRouter.of(context), '/subscription', over: true),
            child: Text(tr('الباقات', 'Plans')),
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
