import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

class FamilyMember {
  const FamilyMember({
    required this.id,
    required this.name,
    required this.owner,
    required this.isMe,
    required this.shareSpending,
    required this.spent,
    required this.sharePercent,
  });

  factory FamilyMember.fromJson(Json json) => FamilyMember(
    id: json['id']! as String,
    name: json['name']! as String,
    owner: json['owner']! as bool,
    isMe: json['isMe']! as bool,
    shareSpending: json['shareSpending']! as bool,
    spent: json['spent']! as int,
    sharePercent: json['sharePercent']! as int,
  );

  final String id;
  final String name;
  final bool owner;
  final bool isMe;
  final bool shareSpending;
  final int spent;
  final int sharePercent;
}

class FamilyExpense {
  const FamilyExpense({
    required this.id,
    required this.memberId,
    required this.title,
    required this.type,
    required this.amount,
    required this.occurredAt,
  });

  factory FamilyExpense.fromJson(Json json) => FamilyExpense(
    id: json['id']! as String,
    memberId: json['memberId']! as String,
    title: json['title'] as String?,
    type: json['type']! as String,
    amount: json['amount']! as int,
    occurredAt: DateTime.parse(json['occurredAt']! as String).toLocal(),
  );

  final String id;
  final String memberId;
  final String? title;
  final String type;
  final int amount;
  final DateTime occurredAt;
}

class Family {
  const Family({
    required this.id,
    required this.name,
    required this.budget,
    required this.currency,
    required this.spent,
    required this.remaining,
    required this.percent,
    required this.owner,
    required this.shareSpending,
    required this.memberLimit,
    required this.members,
    required this.recent,
    this.inviteExpiresAt,
  });

  factory Family.fromJson(Json json) => Family(
    id: json['id']! as String,
    name: json['name']! as String,
    budget: json['budget']! as int,
    currency: json['currency']! as String,
    spent: json['spent']! as int,
    remaining: json['remaining']! as int,
    percent: json['percent']! as int,
    owner: json['owner']! as bool,
    shareSpending: json['shareSpending']! as bool,
    memberLimit: json['memberLimit'] as int?,
    members: (json['members']! as List<Object?>)
        .map((item) => FamilyMember.fromJson(item! as Json))
        .toList(),
    recent: (json['recent']! as List<Object?>)
        .map((item) => FamilyExpense.fromJson(item! as Json))
        .toList(),
    inviteExpiresAt: switch (json['inviteExpiresAt']) {
      final String moment => DateTime.parse(moment).toLocal(),
      _ => null,
    },
  );

  final String id;
  final String name;
  final int budget;
  final String currency;
  final int spent;
  final int remaining;
  final int percent;
  final bool owner;
  final bool shareSpending;
  final int? memberLimit;
  final List<FamilyMember> members;
  final List<FamilyExpense> recent;

  /// Until when the invitation last sent works; the manager only.
  final DateTime? inviteExpiresAt;
}

class FamilyInvite {
  const FamilyInvite(this.code, this.expiresAt);
  final String code;
  final DateTime expiresAt;
}

class FamilyRepository {
  FamilyRepository(this._api);
  final ApiClient _api;

  Future<Family?> get() async {
    final json = (await _api.get('/family'))['family'] as Json?;
    return json == null ? null : Family.fromJson(json);
  }

  Future<void> create(Json body) async {
    await _api.post('/family', body);
  }

  Future<void> update(Json body) async {
    await _api.patch('/family', body);
  }

  Future<void> join(String code) async {
    await _api.post('/family/join', {'code': code});
  }

  Future<void> sharing(bool value) async {
    await _api.patch('/family/sharing', {'shareSpending': value});
  }

  Future<FamilyInvite> invite() async {
    final json = await _api.post('/family/invite');
    return FamilyInvite(
      json['code']! as String,
      DateTime.parse(json['expiresAt']! as String).toLocal(),
    );
  }

  Future<void> cancelInvite() => _api.delete('/family/invite');
  Future<void> removeMember(String id) => _api.delete('/family/members/$id');
  Future<void> leave() => _api.delete('/family/membership');
  Future<void> delete() => _api.delete('/family');
}

final familyRepositoryProvider = Provider<FamilyRepository>(
  (ref) => FamilyRepository(ref.watch(apiClientProvider)),
);

final familyProvider = FutureProvider.autoDispose<Family?>(
  (ref) => ref.watch(familyRepositoryProvider).get(),
  retry: (count, error) => null,
);
