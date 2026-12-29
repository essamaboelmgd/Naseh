import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/split_models.dart';
import '../../../core/localization/app_language.dart';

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

  String get label => isMe ? tr(meName, 'Me') : name;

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

/// The body for POST /splits/preview, or null while the draft has nothing the
/// server could split: fewer than two people, no amount, or no priced item
/// shared by someone still in.
Json? toPreviewSplitBody(SplitDraft draft) {
  if (draft.participants.length < 2) return null;
  final keys = {for (final p in draft.participants) p.key};
  final Object amount;
  if (draft.isByItems) {
    final items = _countedItems(draft, keys);
    if (items.isEmpty) return null;
    amount = items;
  } else {
    final subtotal = parsePiastres(draft.subtotal);
    if (subtotal == null) return null;
    amount = subtotal;
  }
  return {
    'method': draft.method.api,
    'participants': _participantsBody(draft),
    if (amount is int) 'subtotal': amount else 'items': amount,
    'taxPercent': (parseBasisPoints(draft.taxPercent) ?? 0) / 100,
    'servicePercent': (parseBasisPoints(draft.servicePercent) ?? 0) / 100,
  };
}

List<Json> _countedItems(SplitDraft draft, Set<String> keys) => [
  for (final item in draft.items)
    if (_itemPrice(item) != null && item.assignees.any(keys.contains))
      _itemBody(item, draft.participants),
];

Json _itemBody(ItemDraft item, List<ParticipantDraft> participants) => {
  'name': item.name.trim().isEmpty ? '-' : item.name.trim(),
  'price': _itemPrice(item)!,
  'quantity': item.quantity,
  'assignees': [
    for (final p in participants)
      if (item.assignees.contains(p.key)) p.key,
  ],
};

List<Json> _participantsBody(SplitDraft draft) => [
  for (final p in draft.participants)
    {
      'key': p.key,
      'name': p.name,
      if (p.personId != null) 'personId': p.personId,
      if (p.isMe) 'isMe': true,
    },
];

enum SplitField { title, participants, subtotal, items, tax, service }

typedef SplitErrors = Map<SplitField, String>;

SplitErrors validateSplit(SplitDraft draft) {
  final errors = <SplitField, String>{};
  if (draft.title.trim().isEmpty) {
    errors[SplitField.title] = tr('اكتب اسم الفاتورة.', 'Enter a bill name.');
  }
  if (draft.participants.length < 2) {
    errors[SplitField.participants] = tr(
      'ضيف شخص واحد على الأقل معاك.',
      'Add at least one person.',
    );
  }
  if (draft.isByItems) {
    final keys = {for (final p in draft.participants) p.key};
    final problem = _itemsProblem(draft.items, keys);
    if (problem != null) errors[SplitField.items] = problem;
  } else if (parsePiastres(draft.subtotal) == null) {
    errors[SplitField.subtotal] = tr(
      'اكتب إجمالي الفاتورة.',
      'Enter the bill total.',
    );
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
  if (items.isEmpty) {
    return tr('ضيف صنف واحد على الأقل.', 'Add at least one item.');
  }
  for (final item in items) {
    if (item.name.trim().isEmpty) {
      return tr('اكتب اسم كل صنف.', 'Enter a name for each item.');
    }
    if (_itemPrice(item) == null) {
      return tr('اكتب سعر كل صنف.', 'Enter a price for each item.');
    }
    if (!item.assignees.any(keys.contains)) {
      return tr('اختار مين هيدفع في كل صنف.', 'Choose who pays for each item.');
    }
  }
  return null;
}

Json toCreateSplitBody(SplitDraft draft) {
  return {
    'title': draft.title.trim(),
    'method': draft.method.api,
    'participants': _participantsBody(draft),
    if (draft.isByItems)
      'items': [
        for (final item in draft.items) _itemBody(item, draft.participants),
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
