import '../../../core/network/api_client.dart' show Json;
import 'finance_models.dart';
import 'json_helpers.dart';

enum SplitMethod {
  equal('EQUAL'),
  items('ITEMS');

  const SplitMethod(this.api);

  final String api;

  static SplitMethod parse(Object? value) =>
      values.firstWhere((method) => method.api == value);
}

class SplitSummary {
  const SplitSummary({
    required this.id,
    required this.title,
    required this.occurredAt,
    required this.total,
    required this.currency,
    required this.method,
    required this.participantCount,
    required this.claimedCount,
    required this.settledCount,
  });

  factory SplitSummary.fromJson(Json json) => SplitSummary(
    id: json['id']! as String,
    title: json['title']! as String,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    total: json['total']! as int,
    currency: json['currency']! as String,
    method: SplitMethod.parse(json['method']),
    participantCount: json['participantCount']! as int,
    claimedCount: json['claimedCount']! as int,
    settledCount: json['settledCount']! as int,
  );

  final String id;
  final String title;
  final DateTime occurredAt;
  final int total;
  final String currency;
  final SplitMethod method;
  final int participantCount;
  final int claimedCount;
  final int settledCount;
}

class SplitList {
  const SplitList({required this.items, required this.total});

  factory SplitList.fromJson(Json json) => SplitList(
    items: jsonList(json['items'], SplitSummary.fromJson),
    total: jsonMap(json['meta'])['total']! as int,
  );

  final List<SplitSummary> items;
  final int total;
}

class SplitParticipant {
  const SplitParticipant({
    required this.id,
    required this.name,
    required this.personId,
    required this.isMe,
    required this.share,
    required this.claimedPaidAt,
    required this.settledAt,
    required this.debtId,
  });

  factory SplitParticipant.fromJson(Json json) => SplitParticipant(
    id: json['id']! as String,
    name: json['name']! as String,
    personId: json['personId'] as String?,
    isMe: json['isMe']! as bool,
    share: json['share']! as int,
    claimedPaidAt: json['claimedPaidAt'] == null
        ? null
        : DateTime.parse(json['claimedPaidAt']! as String),
    settledAt: json['settledAt'] == null
        ? null
        : DateTime.parse(json['settledAt']! as String),
    debtId: json['debtId'] as String?,
  );

  final String id;
  final String name;
  final String? personId;
  final bool isMe;
  final int share;

  /// They said they paid, from the public page.
  final DateTime? claimedPaidAt;

  /// The owner confirmed the payment.
  final DateTime? settledAt;
  final String? debtId;

  bool get isSettled => settledAt != null;
  bool get isClaimed => claimedPaidAt != null && settledAt == null;
}

class SplitItem {
  const SplitItem({
    required this.id,
    required this.name,
    required this.price,
    required this.quantity,
    required this.assignees,
  });

  factory SplitItem.fromJson(Json json) => SplitItem(
    id: json['id']! as String,
    name: json['name']! as String,
    price: json['price']! as int,
    quantity: json['quantity']! as int,
    assignees: (json['assignees']! as List<Object?>).cast<String>(),
  );

  final String id;
  final String name;

  /// Piastres, for one.
  final int price;
  final int quantity;

  /// Participant ids.
  final List<String> assignees;

  int get lineTotal => price * quantity;
}

class SplitDetail {
  const SplitDetail({
    required this.id,
    required this.title,
    required this.occurredAt,
    required this.subtotal,
    required this.taxPercent,
    required this.servicePercent,
    required this.taxAmount,
    required this.serviceAmount,
    required this.total,
    required this.currency,
    required this.method,
    required this.paidByMe,
    required this.account,
    required this.category,
    required this.publicUrlPath,
    required this.participants,
    required this.items,
  });

  factory SplitDetail.fromJson(Json json) => SplitDetail(
    id: json['id']! as String,
    title: json['title']! as String,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    subtotal: json['subtotal']! as int,
    taxPercent: (json['taxPercent']! as num).toDouble(),
    servicePercent: (json['servicePercent']! as num).toDouble(),
    taxAmount: json['taxAmount']! as int,
    serviceAmount: json['serviceAmount']! as int,
    total: json['total']! as int,
    currency: json['currency']! as String,
    method: SplitMethod.parse(json['method']),
    paidByMe: json['paidByMe']! as bool,
    account: json['account'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['account'])),
    category: json['category'] == null
        ? null
        : CategoryRef.fromJson(jsonMap(json['category'])),
    publicUrlPath: json['publicUrlPath']! as String,
    participants: jsonList(json['participants'], SplitParticipant.fromJson),
    items: jsonList(json['items'], SplitItem.fromJson),
  );

  final String id;
  final String title;
  final DateTime occurredAt;
  final int subtotal;
  final double taxPercent;
  final double servicePercent;
  final int taxAmount;
  final int serviceAmount;
  final int total;
  final String currency;
  final SplitMethod method;
  final bool paidByMe;
  final AccountRef? account;
  final CategoryRef? category;

  /// For example `/s/<token>`, to join with the web origin.
  final String publicUrlPath;
  final List<SplitParticipant> participants;
  final List<SplitItem> items;
}

class SplitShare {
  const SplitShare({required this.key, required this.share});

  factory SplitShare.fromJson(Json json) =>
      SplitShare(key: json['key']! as String, share: json['share']! as int);

  /// The participant key the request used.
  final String key;
  final int share;
}

/// What a split would cost each person, worked out by the server and not saved.
class SplitPreview {
  const SplitPreview({
    required this.subtotal,
    required this.taxAmount,
    required this.serviceAmount,
    required this.total,
    required this.shares,
  });

  factory SplitPreview.fromJson(Json json) => SplitPreview(
    subtotal: json['subtotal']! as int,
    taxAmount: json['taxAmount']! as int,
    serviceAmount: json['serviceAmount']! as int,
    total: json['total']! as int,
    shares: jsonList(json['shares'], SplitShare.fromJson),
  );

  final int subtotal;
  final int taxAmount;
  final int serviceAmount;
  final int total;
  final List<SplitShare> shares;

  /// A participant's share, by the key they were sent with.
  int? shareOf(String key) =>
      shares.where((share) => share.key == key).firstOrNull?.share;
}
