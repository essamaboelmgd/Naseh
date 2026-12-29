import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/system_bars.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/brand_gradient.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/line_chart.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../finance/application/wealth_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../home/presentation/hero_parts.dart';
import '../../home/presentation/home_shell.dart';
import '../../wealth/presentation/add_asset_sheet.dart';
import 'net_worth_parts.dart';
import 'net_worth_sheets.dart';
import '../../../core/localization/app_language.dart';

const _heroOverlap = 28.0;

/// D4: what the user owns minus what they owe, and where it sits.
class NetWorthScreen extends ConsumerWidget {
  const NetWorthScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(netWorthProvider);
    final data = async.value;

    return Scaffold(
      body: AnnotatedRegion<SystemUiOverlayStyle>(
        value: systemBars(context, onBrand: true),
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(netWorthProvider);
            await ref
                .read(netWorthProvider.future)
                .then<void>((_) {}, onError: (Object _) {});
          },
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Hero(data: data),
                _Sheet(
                  child: data == null
                      ? AsyncBody(
                          error: async.hasError
                              ? errorMessage(async.error!)
                              : null,
                          onRetry: () => ref.invalidate(netWorthProvider),
                        )
                      : _Body(data: data),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.data});

  final NetWorth? data;

  @override
  Widget build(BuildContext context) {
    final net = data;
    return BrandGradientBox(
      angle: 129.25,
      padding: EdgeInsets.fromLTRB(
        20,
        MediaQuery.paddingOf(context).top + 12,
        20,
        46,
      ),
      child: Column(
        spacing: 12,
        children: [
          HeroTabRow(
            tabs: [
              HeroTab('نظرة عامة', () => context.go('/')),
              HeroTab('الدخل', () => context.go('/')),
              HeroTab('صافي الثروة', () {}, active: true),
              HeroTab('المدفوعات', () => context.push('/planning/obligations')),
            ],
          ),
          NasehText(
            'صافي ثروتك',
            style: NasehType.bodyStrong.copyWith(
              color: const Color(0xD9FFFFFF),
            ),
          ),
          if (net != null) ...[
            HeroAmount(piastres: net.netWorth, currency: net.currency),
            _ChangePill(net: net),
            _Growth(series: net.series),
          ] else
            const SizedBox(height: 150),
        ],
      ),
    );
  }
}

class _Growth extends StatelessWidget {
  const _Growth({required this.series});

  final List<NetWorthPoint> series;

  @override
  Widget build(BuildContext context) {
    if (series.length < 2) return const SizedBox(height: 70);
    return LineChart(
      values: [for (final point in series) point.netWorth],
      color: Colors.white,
      hole: NasehColors.brand500,
      fromZero: false,
      height: 70,
      semanticLabel: nasehTranslate(context, 'تطور صافي ثروتك'),
    );
  }
}

class _ChangePill extends ConsumerWidget {
  const _ChangePill({required this.net});

  final NetWorth net;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final change = net.change;
    final amount = change?.amount ?? 0;
    final label = change == null
        ? tr('أول يوم بنسجل فيه ثروتك', 'First day of tracking your net worth')
        : amount == 0
        ? tr(
            'زي ما هي ${rangePhrase(net.range)}',
            'No change ${rangePhrase(net.range)}',
          )
        : '${amount > 0 ? '+' : '−'} ${formatAmount(amount.abs())} '
              '${rangePhrase(net.range)}';
    return Semantics(
      button: true,
      hint: nasehTranslate(context, 'غيّر المدة'),
      child: GlassPill(
        onTap: () => showRangeSheet(context),
        children: [
          if (change != null && amount != 0)
            LucideIcon(
              amount > 0 ? Lucide.arrowUp : Lucide.arrowDown,
              size: 14,
              color: Colors.white,
            ),
          GlassLabel(label),
        ],
      ),
    );
  }
}

/// The canvas panel that rides up over the bottom of the gradient.
class _Sheet extends StatelessWidget {
  const _Sheet({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Transform.translate(
      offset: const Offset(0, -_heroOverlap),
      child: Container(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, bottomNavClearance),
        decoration: BoxDecoration(
          color: NasehPalette.of(context).canvas,
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(NasehShape.sheet),
          ),
        ),
        child: child,
      ),
    );
  }
}

class _Body extends StatelessWidget {
  const _Body({required this.data});

  final NetWorth data;

  @override
  Widget build(BuildContext context) {
    if (data.allocation.isEmpty &&
        data.liabilities.isEmpty &&
        data.otherCurrencies.isEmpty &&
        data.otherCurrencyLiabilities.isEmpty) {
      return EmptyState(
        icon: Lucide.pie,
        title: 'لسه مفيش أصول',
        body:
            'ضيف دهب أو شهادة أو أسهم، وضيف حساباتك، وهنحسبلك صافي ثروتك ونتابعها كل يوم.',
        action: NasehButton(
          label: 'ضيف أول أصل',
          icon: Lucide.plus,
          onPressed: () => showAddAssetSheet(context),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        SectionHeader(
          title: 'بتملك إيه',
          action: '+ أصل',
          onTap: () => showAddAssetSheet(context),
        ),
        if (data.allocation.isNotEmpty)
          AssetsPanel(allocation: data.allocation),
        if (data.liabilitiesTotal > 0 || data.liabilities.isNotEmpty)
          LiabilitiesBar(
            total: data.liabilitiesTotal,
            onTap: () => showLiabilitiesSheet(
              context,
              items: data.liabilities,
              total: data.liabilitiesTotal,
              currency: data.currency,
            ),
          ),
        if (data.pricesStale)
          const WealthNote(
            icon: Lucide.clock,
            text: 'بعض الأسعار قديمة، فالقيمة ممكن تكون مختلفة شوية.',
          ),
        if (data.otherCurrencies.isNotEmpty)
          WealthNote(
            icon: Lucide.globe,
            text: tr(
              'عندك فلوس بعملات تانية (${otherCurrenciesText(data.otherCurrencies)}) ومش محسوبة في الإجمالي.',
              'You have money in other currencies (${otherCurrenciesText(data.otherCurrencies)}) that is not in the total.',
            ),
          ),
        for (final group in data.otherCurrencyLiabilities) ...[
          WealthNote(
            icon: Lucide.globe,
            text:
                '${nasehTranslate(context, 'التزامات بعملة تانية')}: '
                '${formatMoney(group.total, currency: group.currency)} · '
                '${nasehTranslate(context, 'مش محسوبة في الإجمالي')}',
          ),
          LiabilitiesBar(
            total: group.total,
            onTap: () => showLiabilitiesSheet(
              context,
              items: group.items,
              total: group.total,
              currency: group.currency,
            ),
          ),
        ],
      ],
    );
  }
}
