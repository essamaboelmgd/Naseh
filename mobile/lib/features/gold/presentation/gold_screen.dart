import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../wealth/presentation/add_asset_sheet.dart';
import '../../wealth/presentation/alert_sheet.dart';
import '../../wealth/presentation/holding_sheet.dart';
import '../../wealth/presentation/trade_sheet.dart';
import '../../wealth/presentation/wealth_widgets.dart';
import 'gold_parts.dart';

/// D5: the value of the user's gold, today's price per karat, and alerts.
class GoldScreen extends ConsumerWidget {
  const GoldScreen({super.key});

  Future<void> _sell(BuildContext context, GoldOverview gold) async {
    final open = [
      for (final holding in gold.holdings)
        if (!holding.closed) holding,
    ];
    if (open.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: NasehText('مفيش دهب مسجّل تبيعه.')),
      );
      return;
    }
    final holding = open.length == 1
        ? open.single
        : await pickHolding(context, open, title: 'هتبيع من أنهي دهب؟');
    if (holding == null || !context.mounted) return;
    await showTradeSheet(context, holding, TradeType.sell);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(goldProvider);
    final gold = async.value;

    return Scaffold(
      appBar: NasehAppBar(
        title: 'دهبك',
        action: NasehIconButton(
          icon: Lucide.bell,
          tooltip: 'تنبيه سعر',
          onPressed: () => showAlertSheet(context),
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(goldProvider);
                await ref
                    .read(goldProvider.future)
                    .then<void>((_) {}, onError: (Object _) {});
              },
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
                children: [
                  if (gold == null)
                    AsyncBody(
                      error: async.hasError ? errorMessage(async.error!) : null,
                      onRetry: () => ref.invalidate(goldProvider),
                    )
                  else
                    ..._content(context, ref, gold),
                ],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              0,
              20,
              MediaQuery.paddingOf(context).bottom + 34,
            ),
            child: Row(
              spacing: 10,
              children: [
                Expanded(
                  child: NasehButton(
                    label: 'بيع',
                    icon: Lucide.arrowDown,
                    variant: NasehButtonVariant.secondary,
                    onPressed: gold == null ? null : () => _sell(context, gold),
                  ),
                ),
                Expanded(
                  child: NasehButton(
                    label: 'اشتريت دهب',
                    icon: Lucide.plus,
                    onPressed: () =>
                        showAddAssetSheet(context, kind: HoldingKind.gold),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _content(
    BuildContext context,
    WidgetRef ref,
    GoldOverview gold,
  ) {
    final open = [
      for (final holding in gold.holdings)
        if (!holding.closed) holding,
    ];
    return [
      GoldHero(gold: gold),
      const SizedBox(height: 14),
      GoldPricesPanel(gold: gold),
      const SizedBox(height: 14),
      GoldAlertsPanel(
        alerts: gold.alerts,
        onToggle: (alert, enabled) async {
          final messenger = ScaffoldMessenger.of(context);
          final router = GoRouter.maybeOf(context);
          try {
            await ref.read(wealthActionsProvider).updateAlert(alert.id, {
              'enabled': enabled,
            });
          } on ApiException catch (error) {
            showErrorSnack(messenger, router, error);
          }
        },
        onEdit: (alert) => showAlertSheet(context, editing: alert),
        onAdd: () => showAlertSheet(context),
      ),
      if (open.isNotEmpty) ...[
        const SizedBox(height: 14),
        NasehText('مشترياتك', style: NasehType.h3),
        const SizedBox(height: 8),
        RowsPanel(
          children: [
            for (final holding in open)
              HoldingRow(
                holding: holding,
                onTap: () => showHoldingSheet(context, holding.id),
              ),
          ],
        ),
      ],
    ];
  }
}
