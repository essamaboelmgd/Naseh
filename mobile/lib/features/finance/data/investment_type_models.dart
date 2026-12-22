import '../../../core/network/api_client.dart' show Json;
import 'wealth_models.dart';

/// One entry of the admin-managed catalogue a holding can be added from:
/// "شهادة البنك الأهلي الثلاثية", "صندوق EGX30", "عائد يومي على Thndr".
class InvestmentType {
  const InvestmentType({
    required this.id,
    required this.kind,
    required this.nameAr,
    required this.nameEn,
    required this.active,
    required this.defaultAnnualRateBp,
    required this.payoutOptions,
  });

  /// Null when the kind is one this build does not know, so it can be skipped.
  static InvestmentType? tryParse(Json json) {
    final kind = HoldingKind.tryParse(json['kind']);
    if (kind == null) return null;
    return InvestmentType(
      id: json['id']! as String,
      kind: kind,
      nameAr: json['nameAr']! as String,
      nameEn: json['nameEn']! as String,
      active: json['active']! as bool,
      defaultAnnualRateBp: json['defaultAnnualRateBp'] as int?,
      payoutOptions: [
        for (final option in (json['payoutOptions'] as List<Object?>?) ?? [])
          ?PayoutFrequency.tryParse(option),
      ],
    );
  }

  final String id;
  final HoldingKind kind;
  final String nameAr;
  final String nameEn;

  /// Inactive types stay for the holdings already made from them.
  final bool active;

  /// The suggested yearly rate, 2700 is 27%.
  final int? defaultAnnualRateBp;

  /// The schedules this type offers; empty means any the kind allows.
  final List<PayoutFrequency> payoutOptions;

  String name({required bool english}) => english ? nameEn : nameAr;
}

/// The catalogue as `GET /investment-types` returns it, unknown kinds dropped.
List<InvestmentType> parseInvestmentTypes(Json body) => [
  for (final item in (body['types']! as List<Object?>))
    ?InvestmentType.tryParse(item! as Json),
];
