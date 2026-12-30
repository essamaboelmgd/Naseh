import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/home_shell.dart';
import '../../networth/presentation/net_worth_parts.dart';
import '../../waitlist/application/launch_provider.dart';
import '../../wealth/presentation/add_asset_sheet.dart';
import '../../wealth/presentation/holding_sheet.dart';
import '../../wealth/presentation/wealth_style.dart';
import '../../wealth/presentation/wealth_widgets.dart';
import '../../../core/localization/app_language.dart';

Map<InvestmentTab, String> get _tabLabels => {
  InvestmentTab.all: tr('الكل', 'All'),
  InvestmentTab.stocks: tr('أسهم', 'Stocks'),
  InvestmentTab.certificates: tr('شهادات', 'Certificates'),
  InvestmentTab.crypto: tr('كريبتو', 'Crypto'),
  InvestmentTab.funds: tr('صناديق', 'Funds'),
};

/// D6: stocks, certificates and crypto, what they are worth and earned.
class InvestmentsScreen extends ConsumerStatefulWidget {
  const InvestmentsScreen({super.key});

  @override
  ConsumerState<InvestmentsScreen> createState() => _InvestmentsScreenState();
}

class _InvestmentsScreenState extends ConsumerState<InvestmentsScreen> {
  var _tab = InvestmentTab.all;

  HoldingKind? get _tabKind =>
      _tab.kinds.length == 1 ? _tab.kinds.single : null;

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(investmentsProvider(_tab));
    final list = async.value;
    final stocksOpen = ref.watch(stocksOpenProvider).value ?? false;
    final stocksSoon = _tab == InvestmentTab.stocks && !stocksOpen;
    final addKind = stocksSoon ? null : _tabKind;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(investmentsProvider);
            await ref
                .read(investmentsProvider(_tab).future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 4, 20, bottomNavClearance),
            children: [
              PageHeader(
                title: 'استثماراتك',
                actions: [
                  NasehIconButton(
                    icon: Lucide.plus,
                    tooltip: 'أصل جديد',
                    style: NasehIconStyle.ink,
                    onPressed: () => showAddAssetSheet(context, kind: addKind),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              NasehSegments<InvestmentTab>(
                options: _tabLabels,
                selected: _tab,
                onSelected: (tab) => setState(() => _tab = tab),
              ),
              const SizedBox(height: 14),
              if (list == null)
                AsyncBody(
                  error: async.hasError ? errorMessage(async.error!) : null,
                  onRetry: () => ref.invalidate(investmentsProvider(_tab)),
                )
              else if (list.holdings.isEmpty && stocksSoon)
                EmptyState(
                  icon: Lucide.trend,
                  title: tr('الأسهم قريبًا', 'Stocks are coming soon'),
                  body: tr(
                    'بندوّر على مصدر أسعار نثق فيه. لحد ما نلاقيه، تقدر تضيف '
                        'شهادات وكريبتو وصناديق.',
                    'We are looking for a price source we trust. Until then '
                        'you can add certificates, crypto and funds.',
                  ),
                )
              else if (list.holdings.isEmpty)
                EmptyState(
                  icon: Lucide.trend,
                  title: 'لسه مفيش استثمارات',
                  body:
                      'ضيف شهادة أو كريبتو أو صندوق، وهنتابع القيمة والعائد من الأسعار المسجّلة.',
                  action: NasehButton(
                    label: 'ضيف أول أصل',
                    icon: Lucide.plus,
                    onPressed: () => showAddAssetSheet(context, kind: addKind),
                  ),
                )
              else
                ..._content(context, list),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _content(BuildContext context, HoldingList list) {
    final summary = list.summary;
    final stocks = list.ofKind(HoldingKind.stock);
    final others = [
      ...list.ofKind(HoldingKind.certificate),
      ...list.ofKind(HoldingKind.crypto),
      ...list.ofKind(HoldingKind.fund),
      ...list.ofKind(HoldingKind.yieldProduct),
    ];
    final othersTitle = switch (_tabKind) {
      HoldingKind.certificate => tr('شهادات', 'Certificates'),
      HoldingKind.crypto => tr('كريبتو', 'Crypto'),
      HoldingKind.fund => tr('صناديق', 'Funds'),
      _ =>
        list.ofKind(HoldingKind.fund).isNotEmpty ||
                list.ofKind(HoldingKind.yieldProduct).isNotEmpty
            ? tr('استثمارات أخرى', 'Other investments')
            : tr('شهادات وكريبتو', 'Certificates and crypto'),
    };
    void open(Holding holding) => showHoldingSheet(context, holding.id);

    return [
      InvestmentSummary(summary: summary),
      if (_tab == InvestmentTab.certificates && summary.monthlyFixedIncome > 0)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: _FixedIncome(amount: summary.monthlyFixedIncome),
        ),
      if (stocks.isNotEmpty) ...[
        _title('أسهم البورصة المصرية'),
        RowsPanel(
          children: [
            for (final holding in stocks)
              HoldingRow(holding: holding, onTap: () => open(holding)),
          ],
        ),
      ],
      if (others.isNotEmpty) ...[
        _title(othersTitle),
        RowsPanel(
          children: [
            for (final holding in others)
              HoldingRow(holding: holding, onTap: () => open(holding)),
          ],
        ),
      ],
      if (summary.pricesStale) ...[
        const SizedBox(height: 14),
        const WealthNote(
          icon: Lucide.clock,
          text: 'بعض الأسعار قديمة، فالقيم ممكن تكون مختلفة شوية.',
        ),
      ],
    ];
  }

  Widget _title(String text) => Padding(
    padding: const EdgeInsets.only(top: 18, bottom: 14),
    child: NasehText(text, style: NasehType.h3),
  );
}

/// The two cards under the tabs: what it is worth and what it earned.
class InvestmentSummary extends StatelessWidget {
  const InvestmentSummary({super.key, required this.summary});

  final HoldingsSummary summary;

  @override
  Widget build(BuildContext context) {
    final profit = summary.profit;
    final tone = profit < 0
        ? context.tone(NasehColors.danger500)
        : context.tone(NasehColors.brand600);
    return Row(
      spacing: 10,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: _FigureCard(
            label: 'العائد الكلي',
            amount: formatSigned(profit),
            color: tone,
            footer: summary.profitBp == null
                ? null
                : signedBp(summary.profitBp!),
          ),
        ),
        Expanded(
          child: _FigureCard(
            label: 'قيمة استثماراتك',
            amount: formatAmount(summary.value),
          ),
        ),
      ],
    );
  }
}

class _FigureCard extends StatelessWidget {
  const _FigureCard({
    required this.label,
    required this.amount,
    this.color,
    this.footer,
  });

  final String label;
  final String amount;
  final Color? color;
  final String? footer;

  @override
  Widget build(BuildContext context) {
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: NasehPalette.of(context).line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 2,
        children: [
          NasehText(label, style: muted),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              spacing: 6,
              children: [
                Text(
                  amount,
                  textDirection: TextDirection.ltr,
                  style: NasehType.numberM.copyWith(
                    color: color ?? NasehPalette.of(context).ink,
                  ),
                ),
                NasehText(
                  'ج.م',
                  style: muted.copyWith(fontWeight: FontWeight.w500),
                ),
              ],
            ),
          ),
          if (footer != null)
            Text(footer!, textDirection: TextDirection.ltr, style: muted),
        ],
      ),
    );
  }
}

class _FixedIncome extends StatelessWidget {
  const _FixedIncome({required this.amount});

  final int amount;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: context.tone(NasehColors.brand50),
        borderRadius: BorderRadius.circular(NasehRadius.md),
      ),
      child: Row(
        spacing: 10,
        children: [
          LucideIcon(
            Lucide.cash,
            size: 18,
            color: context.tone(NasehColors.brand600),
          ),
          Expanded(
            child: NasehText('عائد شهري ثابت', style: NasehType.bodyStrong),
          ),
          Text(
            tr('${formatAmount(amount)} ج.م', '${formatAmount(amount)} EGP'),
            textDirection: TextDirection.ltr,
            style: NasehType.bodyStrong.copyWith(
              color: context.tone(NasehColors.brand600),
            ),
          ),
        ],
      ),
    );
  }
}
