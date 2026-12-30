import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/wealth_models.dart';
import '../../goals/presentation/goal_style.dart' show dayMonth, monthYear;
import '../../../core/localization/app_language.dart';

/// 420 → "4.2", 2700 → "27". Basis points as the percent the design shows.
String formatBp(int bp) {
  final whole = bp ~/ 100;
  final fraction = bp % 100;
  if (fraction == 0) return formatCount(whole);
  final digits = fraction
      .toString()
      .padLeft(2, '0')
      .replaceFirst(RegExp(r'0$'), '');
  return '${formatCount(whole)}.$digits';
}

/// "+4.2%", "−1.1%" or "0%", written left to right as the frames do.
String signedBp(int bp) {
  if (bp == 0) return '0%';
  return '\u200E${bp > 0 ? '+' : '−'}${formatBp(bp.abs())}%';
}

/// "10.500" → "10.5", "42.000" → "42", as the weight reads aloud.
String plainQuantity(String quantity) {
  if (!quantity.contains('.')) return quantity;
  final trimmed = quantity
      .replaceFirst(RegExp(r'0+$'), '')
      .replaceFirst(RegExp(r'\.$'), '');
  return trimmed.isEmpty ? '0' : trimmed;
}

/// Arabic counting: one, two, 3 to 10 in the plural, then the singular again.
String countedNoun(
  int count, {
  required String one,
  required String two,
  required String few,
  required String many,
}) => switch (count) {
  1 => one,
  2 => two,
  >= 3 && <= 10 => '${formatCount(count)} $few',
  _ => '${formatCount(count)} $many',
};

String assetCount(int count) =>
    countedNoun(count, one: 'أصل واحد', two: 'أصلين', few: 'أصول', many: 'أصل');

String installmentCount(int count) => countedNoun(
  count,
  one: 'قسط واحد',
  two: 'قسطين',
  few: 'أقساط',
  many: 'قسط',
);

String alertCount(int count) => countedNoun(
  count,
  one: 'تنبيه واحد',
  two: 'تنبيهين',
  few: 'تنبيهات',
  many: 'تنبيه',
);

/// "40 سهم" with the quantity as the API wrote it.
String shareCount(String quantity) =>
    tr('${plainQuantity(quantity)} سهم', '${plainQuantity(quantity)} shares');

String gramsText(String grams) =>
    tr('${plainQuantity(grams)} جرام', '${plainQuantity(grams)} g');

String karatName(int karat) => tr('عيار $karat', '${karat}K');

class AssetStyle {
  const AssetStyle(this.label, this.icon, this.background, this.foreground);

  final String label;
  final LucideIconData icon;
  final Color background;
  final Color foreground;
}

const _gold = AssetStyle(
  'دهب',
  Lucide.gold,
  NasehColors.warning50,
  NasehColors.warning700,
);
const _cash = AssetStyle(
  'بنوك ومحافظ',
  Lucide.wallet,
  NasehColors.brand50,
  NasehColors.brand500,
);
const _certificate = AssetStyle(
  'شهادات',
  Lucide.bank,
  NasehColors.info50,
  NasehColors.info500,
);
const _stock = AssetStyle(
  'أسهم البورصة',
  Lucide.trend,
  NasehColors.violet100,
  NasehColors.violet600,
);
const _crypto = AssetStyle(
  'كريبتو',
  Lucide.bitcoin,
  NasehColors.warning50,
  NasehColors.warning700,
);
const _realEstate = AssetStyle(
  'عقارات',
  Lucide.home,
  NasehColors.sky100,
  NasehColors.sky600,
);
const _other = AssetStyle(
  'أصول تانية',
  Lucide.briefcase,
  NasehColors.bgSoft,
  NasehColors.ink600,
);
const _receivable = AssetStyle(
  'فلوس ليك عند الناس',
  Lucide.users,
  NasehColors.teal50,
  NasehColors.teal500,
);

AssetStyle assetStyle(AssetClass assetClass) => switch (assetClass) {
  AssetClass.gold => _gold,
  AssetClass.cashBank => _cash,
  AssetClass.certificate => _certificate,
  AssetClass.stock => _stock,
  AssetClass.crypto => _crypto,
  AssetClass.realEstate => _realEstate,
  AssetClass.other => _other,
  AssetClass.receivable => _receivable,
};

/// The colour of an allocation bar: the strong tone of the class.
Color assetBarColor(AssetClass assetClass) => switch (assetClass) {
  AssetClass.gold => NasehColors.accent500,
  AssetClass.cashBank => NasehColors.brand500,
  AssetClass.certificate => NasehColors.info500,
  AssetClass.stock => NasehColors.violet600,
  AssetClass.crypto => NasehColors.orange400,
  AssetClass.realEstate => NasehColors.sky600,
  AssetClass.other => NasehColors.ink400,
  AssetClass.receivable => NasehColors.teal500,
};

AssetStyle holdingStyle(HoldingKind kind) => switch (kind) {
  HoldingKind.gold => _gold,
  HoldingKind.stock => _stock,
  HoldingKind.certificate => const AssetStyle(
    'شهادات',
    Lucide.shieldCheck,
    NasehColors.brand50,
    NasehColors.brand500,
  ),
  HoldingKind.crypto => _crypto,
  HoldingKind.realEstate => _realEstate,
  HoldingKind.other => _other,
  HoldingKind.fund => _stock,
  HoldingKind.yieldProduct => const AssetStyle(
    'منتجات بعائد',
    Lucide.coin,
    NasehColors.teal50,
    NasehColors.teal500,
  ),
};

Map<HoldingKind, String> get holdingKindLabels => {
  HoldingKind.gold: tr('دهب', 'Gold'),
  HoldingKind.stock: tr('سهم', 'Stock'),
  HoldingKind.certificate: tr('شهادة', 'Certificate'),
  HoldingKind.crypto: tr('كريبتو', 'Crypto'),
  HoldingKind.realEstate: tr('عقار', 'Real estate'),
  HoldingKind.other: tr('أصل تاني', 'Other asset'),
  HoldingKind.fund: tr('صندوق استثمار', 'Investment fund'),
  HoldingKind.yieldProduct: tr('منتج بعائد', 'Yield product'),
};

String holdingTitle(Holding holding) {
  final name = holding.name;
  final symbol = holding.symbol;
  return switch (holding.kind) {
    HoldingKind.gold =>
      holding.isPound
          ? tr('جنيه دهب', 'Gold pound')
          : tr(
              'دهب ${karatName(holding.karat ?? 21)}',
              '${karatName(holding.karat ?? 21)} gold',
            ),
    HoldingKind.stock => [?name, ?symbol].join(' · '),
    HoldingKind.crypto => name ?? symbol ?? '',
    _ => name ?? holdingKindLabels[holding.kind]!,
  };
}

String holdingSubtitle(Holding holding) {
  final quantity = holding.quantity;
  switch (holding.kind) {
    case HoldingKind.gold:
      if (quantity == null) return '';
      return holding.isPound
          ? tr(
              '${plainQuantity(quantity)} جنيه',
              'Gold pounds: ${plainQuantity(quantity)}',
            )
          : gramsText(quantity);
    case HoldingKind.stock:
      final average = holding.averageCost;
      return [
        if (quantity != null) shareCount(quantity),
        if (average != null)
          tr(
            'متوسط ${formatAmount(average)}',
            'average ${formatAmount(average)}',
          ),
      ].join(' · ');
    case HoldingKind.crypto:
      return quantity == null
          ? ''
          : '${plainQuantity(quantity)} ${holding.symbol ?? ''}'.trim();
    case HoldingKind.certificate:
      final certificate = holding.certificate;
      if (certificate == null) return '';
      if (certificate.status == CertificateStatus.redeemed) {
        return tr('تم استرداد الشهادة', 'Certificate redeemed');
      }
      final income = certificate.monthlyIncome;
      return [
        certificate.status == CertificateStatus.matured
            ? tr(
                'استحقت ${monthYear(certificate.endDate)}',
                'Matured ${monthYear(certificate.endDate)}',
              )
            : tr(
                'تستحق ${monthYear(certificate.endDate)}',
                'Matures ${monthYear(certificate.endDate)}',
              ),
        if (income != null)
          tr(
            'عائد شهري ${formatAmount(income)}',
            'monthly return ${formatAmount(income)}',
          ),
      ].join(' · ');
    case HoldingKind.yieldProduct:
      return yieldProductSubtitle(holding.yieldProduct);
    case HoldingKind.realEstate:
    case HoldingKind.other:
    case HoldingKind.fund:
      return holding.note ?? '';
  }
}

/// "عائد 20% · الدفعة الجاية 15 يناير: 1,250", using only what the server
/// returned for the next period.
String yieldProductSubtitle(YieldProduct? product) {
  if (product == null) return '';
  final next = product.nextPeriodDate;
  final interest = product.nextPeriodInterest;
  return [
    tr(
      'عائد ${formatBp(product.annualRateBp)}%',
      '${formatBp(product.annualRateBp)}% return',
    ),
    if (next != null)
      interest == null
          ? tr(
              'الدفعة الجاية ${dayMonth(next)}',
              'next payout ${dayMonth(next)}',
            )
          : tr(
              'الدفعة الجاية ${dayMonth(next)}: ${formatAmount(interest)}',
              'next payout ${dayMonth(next)}: ${formatAmount(interest)}',
            ),
  ].join(' · ');
}

/// The note under a row when its price is old or missing, else null.
String? priceNote(Holding holding) => switch (holding.priceStatus) {
  PriceStatus.missing => tr(
    'مفيش سعر لسه، القيمة بسعر الشراء',
    'No price yet. Value uses the purchase price.',
  ),
  PriceStatus.stale => tr('السعر قديم', 'Price is out of date'),
  PriceStatus.missingProvider => tr(
    'القيمة محدثة يدويًا',
    'Value updated manually',
  ),
  _ => null,
};

String updatedAt(DateTime? asOf) => asOf == null
    ? ''
    : tr('آخر تحديث ${formatTime(asOf)}', 'Last updated ${formatTime(asOf)}');
