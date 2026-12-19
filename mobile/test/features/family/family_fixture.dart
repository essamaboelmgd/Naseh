import 'package:dio/dio.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';

DateTime familyNow() => DateTime(2026, 12, 19, 10);

Json familyFixture() => {
  'id': 'family',
  'name': 'عيلة عصام',
  'budget': 1400000,
  'currency': 'EGP',
  'spent': 945000,
  'remaining': 455000,
  'percent': 68,
  'owner': true,
  'shareSpending': true,
  'memberLimit': 5,
  'members': [
    {
      'id': 'a',
      'name': 'عصام',
      'owner': true,
      'isMe': true,
      'shareSpending': true,
      'spent': 520000,
      'sharePercent': 55,
    },
    {
      'id': 'b',
      'name': 'سارة',
      'owner': false,
      'isMe': false,
      'shareSpending': true,
      'spent': 275000,
      'sharePercent': 29,
    },
    {
      'id': 'c',
      'name': 'ليلى',
      'owner': false,
      'isMe': false,
      'shareSpending': true,
      'spent': 150000,
      'sharePercent': 16,
    },
  ],
  'recent': [
    {
      'id': 'expense',
      'memberId': 'b',
      'title': 'سوبرماركت',
      'type': 'EXPENSE',
      'amount': 15000,
      'occurredAt': familyNow().toUtc().toIso8601String(),
    },
  ],
};

class FamilyTestApi extends ApiClient {
  FamilyTestApi({this.family}) : super(Dio());

  Json? family;
  final calls = <(String, String, Object?)>[];
  bool fail = false;

  void _check() {
    if (fail) throw const ApiException.network();
  }

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    _check();
    calls.add(('GET', path, null));
    return {'family': family};
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    _check();
    calls.add(('POST', path, body));
    if (path == '/family/invite') {
      return {
        'code':
            'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        'expiresAt': DateTime(2026, 12, 20, 10).toUtc().toIso8601String(),
      };
    }
    if (path == '/family') {
      final values = body! as Json;
      family = familyFixture()
        ..addAll(values)
        ..addAll({
          'spent': 0,
          'remaining': values['budget'],
          'percent': 0,
          'shareSpending': false,
          'recent': <Object?>[],
          'members': [
            {
              'id': 'a',
              'name': 'عصام',
              'owner': true,
              'isMe': true,
              'shareSpending': false,
              'spent': 0,
              'sharePercent': 0,
            },
          ],
        });
    }
    if (path == '/family/join') family = familyFixture()..['owner'] = false;
    return {'family': family};
  }

  @override
  Future<Json> patch(String path, Object body) async {
    _check();
    calls.add(('PATCH', path, body));
    if (path == '/family/sharing') {
      final value = (body as Json)['shareSpending']! as bool;
      family!['shareSpending'] = value;
      final me = (family!['members']! as List<Object?>).cast<Json>().firstWhere(
        (m) => m['isMe'] == true,
      );
      me['shareSpending'] = value;
      if (!value) {
        me['spent'] = 0;
        me['sharePercent'] = 0;
      }
    } else {
      family!.addAll(body as Json);
    }
    return {'family': family};
  }

  @override
  Future<void> delete(String path, {Object? body}) async {
    _check();
    calls.add(('DELETE', path, null));
    if (path == '/family' || path == '/family/membership') {
      family = null;
    } else {
      (family!['members']! as List<Object?>).removeWhere(
        (m) => path == '/family/members/${(m! as Json)['id']}',
      );
    }
  }
}
