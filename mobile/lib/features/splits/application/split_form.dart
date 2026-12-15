import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/split_models.dart';

const maxParticipants = 30;
const maxItems = 100;
const maxQuantity = 100;
const maxSplitPercentBasisPoints = 3000;
const meKey = 'me';
const meName = 'أنا';

class ParticipantDraft {
  const ParticipantDraft({
    required this.key,
    required this.name,
    this.personId,
    this.isMe = false,
  });

  static const me = ParticipantDraft(key: meKey, name: meName, isMe: true);

  final String key;
  final String name;
  final String? personId;
  final bool isMe;
}

class ItemDraft {
  const ItemDraft({
    required this.key,
    this.name = '',
    this.price = '',
    this.quantity = 1,
    this.assignees = const {},
  });

  /// Identifies the row in the builder, never sent to the server.
  final String key;
  final String name;
  final String price;
  final int quantity;

  /// Participant keys.
  final Set<String> assignees;

  ItemDraft copyWith({
    String? name,
    String? price,
    int? quantity,
    Set<String>? assignees,
  }) => ItemDraft(
    key: key,
    name: name ?? this.name,
    price: price ?? this.price,
    quantity: quantity ?? this.quantity,
    assignees: assignees ?? this.assignees,
  );
}

/// Everything the split builder collects.
class SplitDraft {
  const SplitDraft({
    this.title = '',
    this.method = SplitMethod.equal,
    this.participants = const [ParticipantDraft.me],
    this.items = const [],
    this.subtotal = '',
    this.taxPercent = '',
    this.servicePercent = '',
    this.paidByMe = true,
    this.accountId = '',
    this.categoryId = '',
  });

  final String title;
  final SplitMethod method;
  final List<ParticipantDraft> participants;
  final List<ItemDraft> items;

  /// The bill amount, for an equal split.
  final String subtotal;
  final String taxPercent;
  final String servicePercent;
  final bool paidByMe;
  final String accountId;
  final String categoryId;

  bool get isByItems => method == SplitMethod.items;

  SplitDraft copyWith({
    String? title,
    SplitMethod? method,
    List<ParticipantDraft>? participants,
    List<ItemDraft>? items,
    String? subtotal,
    String? taxPercent,
    String? servicePercent,
    bool? paidByMe,
    String? accountId,
    String? categoryId,
  }) => SplitDraft(
    title: title ?? this.title,
    method: method ?? this.method,
    participants: participants ?? this.participants,
    items: items ?? this.items,
    subtotal: subtotal ?? this.subtotal,
    taxPercent: taxPercent ?? this.taxPercent,
    servicePercent: servicePercent ?? this.servicePercent,
    paidByMe: paidByMe ?? this.paidByMe,
    accountId: accountId ?? this.accountId,
    categoryId: categoryId ?? this.categoryId,
  );

  SplitDraft withParticipant(ParticipantDraft participant) =>
      copyWith(participants: [...participants, participant]);

  /// Drops a participant and every item assignment that pointed at them.
  SplitDraft withoutParticipant(String key) => copyWith(
    participants: [
      for (final p in participants)
        if (p.key != key) p,
    ],
    items: [
      for (final item in items)
        item.copyWith(assignees: {...item.assignees}..remove(key)),
    ],
  );

  SplitDraft withItem(ItemDraft item) => copyWith(items: [...items, item]);

  SplitDraft withoutItem(String key) => copyWith(
    items: [
      for (final item in items)
        if (item.key != key) item,
    ],
  );

  SplitDraft updatedItem(ItemDraft updated) => copyWith(
    items: [for (final item in items) item.key == updated.key ? updated : item],
  );
}

/// The next free participant key, "p1", "p2", and so on.
String nextParticipantKey(SplitDraft draft) {
  final taken = {for (final p in draft.participants) p.key};
  var index = 1;
  while (taken.contains('p$index')) {
    index++;
  }
  return 'p$index';
}

/// Basis points of "14" or "12.5"; blank counts as none. Null when invalid.
int? parseBasisPoints(String text) {
  if (text.trim().isEmpty) return 0;
  final points = parseSignedPiastres(text);
  if (points == null || points < 0 || points > maxSplitPercentBasisPoints) {
    return null;
  }
  return points;
}

int? _itemPrice(ItemDraft item) => parsePiastres(item.price);

/// An item the preview can count: priced, and shared by someone still in.
bool _countable(ItemDraft item, Set<String> keys) =>
    _itemPrice(item) != null && item.assignees.any(keys.contains);

class SplitPreview {
  const SplitPreview({
    required this.subtotal,
    required this.tax,
    required this.service,
    required this.total,
    required this.shares,
  });

  final int subtotal;
  final int tax;
  final int service;
  final int total;

  /// Each participant's share, in the order of the draft's participants.
  final List<int> shares;
}

/// The same arithmetic as the server, so the preview matches what is saved.
/// Null while the draft has no amount to split.
SplitPreview? previewSplit(SplitDraft draft) {
  final participants = draft.participants;
  if (participants.isEmpty) return null;
  final taxPoints = parseBasisPoints(draft.taxPercent) ?? 0;
  final servicePoints = parseBasisPoints(draft.servicePercent) ?? 0;
  final keys = {for (final p in participants) p.key};

  final List<BigInt> base;
  final BigInt subtotal;
  if (draft.isByItems) {
    final counted = [
      for (final item in draft.items)
        if (_countable(item, keys)) item,
    ];
    base = List.filled(participants.length, BigInt.zero);
    for (final item in counted) {
      final line = BigInt.from(_itemPrice(item)!) * BigInt.from(item.quantity);
      final order = [
        for (var i = 0; i < participants.length; i++)
          if (item.assignees.contains(participants[i].key)) i,
      ];
      final parts = _splitEvenly(line, order.length);
      for (var i = 0; i < order.length; i++) {
        base[order[i]] += parts[i];
      }
    }
    subtotal = base.fold(BigInt.zero, (sum, share) => sum + share);
  } else {
    final amount = parsePiastres(draft.subtotal);
    if (amount == null) return null;
    subtotal = BigInt.from(amount);
    base = _splitEvenly(subtotal, participants.length);
  }
  if (subtotal == BigInt.zero) return null;

  final tax = _percentOf(subtotal, taxPoints);
  final service = _percentOf(subtotal, servicePoints);
  final total = subtotal + tax + service;
  return SplitPreview(
    subtotal: subtotal.toInt(),
    tax: tax.toInt(),
    service: service.toInt(),
    total: total.toInt(),
    shares: [
      for (final share in _proportional(base, subtotal, total)) share.toInt(),
    ],
  );
}

final _basisPoints = BigInt.from(10000);

BigInt _percentOf(BigInt amount, int points) =>
    (amount * BigInt.from(points) + _basisPoints ~/ BigInt.two) ~/ _basisPoints;

List<BigInt> _splitEvenly(BigInt amount, int count) {
  final parts = BigInt.from(count);
  final base = amount ~/ parts;
  final extra = (amount % parts).toInt();
  return [
    for (var i = 0; i < count; i++)
      base + (i < extra ? BigInt.one : BigInt.zero),
  ];
}

/// Spreads [total] over [base] in proportion; the piastres lost to rounding go
/// to the largest remainders so the shares add up to [total] exactly.
List<BigInt> _proportional(List<BigInt> base, BigInt subtotal, BigInt total) {
  final whole = [for (final share in base) total * share ~/ subtotal];
  final rest = [for (final share in base) total * share % subtotal];
  var leftover = (total - whole.fold(BigInt.zero, (sum, w) => sum + w)).toInt();
  final order = List.generate(base.length, (i) => i)
    ..sort((a, b) {
      final byRest = rest[b].compareTo(rest[a]);
      return byRest != 0 ? byRest : a.compareTo(b);
    });
  for (final index in order) {
    if (leftover <= 0) break;
    whole[index] += BigInt.one;
    leftover--;
  }
  return whole;
}

enum SplitField { title, participants, subtotal, items, tax, service }

typedef SplitErrors = Map<SplitField, String>;

SplitErrors validateSplit(SplitDraft draft) {
  final errors = <SplitField, String>{};
  if (draft.title.trim().isEmpty) {
    errors[SplitField.title] = 'اكتب اسم الفاتورة.';
  }
  if (draft.participants.length < 2) {
    errors[SplitField.participants] = 'ضيف شخص واحد على الأقل معاك.';
  }
  if (draft.isByItems) {
    final keys = {for (final p in draft.participants) p.key};
    final problem = _itemsProblem(draft.items, keys);
    if (problem != null) errors[SplitField.items] = problem;
  } else if (parsePiastres(draft.subtotal) == null) {
    errors[SplitField.subtotal] = 'اكتب إجمالي الفاتورة.';
  }
  const percentError = 'اكتب نسبة من 0 لـ 30.';
  if (parseBasisPoints(draft.taxPercent) == null) {
    errors[SplitField.tax] = percentError;
  }
  if (parseBasisPoints(draft.servicePercent) == null) {
    errors[SplitField.service] = percentError;
  }
  return errors;
}

String? _itemsProblem(List<ItemDraft> items, Set<String> keys) {
  if (items.isEmpty) return 'ضيف صنف واحد على الأقل.';
  for (final item in items) {
    if (item.name.trim().isEmpty) return 'اكتب اسم كل صنف.';
    if (_itemPrice(item) == null) return 'اكتب سعر كل صنف.';
    if (!item.assignees.any(keys.contains)) {
      return 'اختار مين هيدفع في كل صنف.';
    }
  }
  return null;
}

Json toCreateSplitBody(SplitDraft draft) {
  final keys = {for (final p in draft.participants) p.key};
  return {
    'title': draft.title.trim(),
    'method': draft.method.api,
    'participants': [
      for (final p in draft.participants)
        {
          'key': p.key,
          'name': p.name,
          if (p.personId != null) 'personId': p.personId,
          if (p.isMe) 'isMe': true,
        },
    ],
    if (draft.isByItems)
      'items': [
        for (final item in draft.items)
          {
            'name': item.name.trim(),
            'price': _itemPrice(item)!,
            'quantity': item.quantity,
            'assignees': [
              for (final p in draft.participants)
                if (item.assignees.contains(p.key) && keys.contains(p.key))
                  p.key,
            ],
          },
      ]
    else
      'subtotal': parsePiastres(draft.subtotal)!,
    'taxPercent': (parseBasisPoints(draft.taxPercent) ?? 0) / 100,
    'servicePercent': (parseBasisPoints(draft.servicePercent) ?? 0) / 100,
    'paidByMe': draft.paidByMe,
    if (draft.paidByMe && draft.accountId.isNotEmpty)
      'accountId': draft.accountId,
    if (draft.categoryId.isNotEmpty) 'categoryId': draft.categoryId,
    'createPeople': true,
  };
}
