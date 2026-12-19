import 'package:dio/dio.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';

DateTime organizerNow() => DateTime(2026, 12, 16, 10);

class OrganizerTestApi extends ApiClient {
  OrganizerTestApi() : super(Dio());

  final items = <Json>[
    {
      'id': 'appointment',
      'title': 'تجديد رخصة العربية',
      'kind': 'APPOINTMENT',
      'dueAt': DateTime(2026, 12, 17, 11).toUtc().toIso8601String(),
      'priority': 'NORMAL',
      'completed': false,
      'amount': 125000,
      'currency': 'EGP',
      'reserved': false,
      'remindAt': null,
    },
    for (final (id, title, priority, completed, amount) in [
      ('internet', 'ادفع فاتورة النت', 'IMPORTANT', false, 45000),
      ('statement', 'اطلب كشف حساب CIB', 'NORMAL', false, null),
      ('emergency', 'حوّل لصندوق الطوارئ', 'NORMAL', true, 150000),
      ('gamia', 'رجّع لكريم الجمعية', 'NORMAL', true, 120000),
    ])
      {
        'id': id,
        'title': title,
        'kind': 'TASK',
        'dueAt': null,
        'priority': priority,
        'completed': completed,
        'amount': amount,
        'currency': amount == null ? null : 'EGP',
      },
  ];

  final calls = <(String, String, Object?)>[];
  bool fail = false;
  String? reserveError;

  void _check() {
    if (fail) throw const ApiException.network();
  }

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    _check();
    calls.add(('GET', path, null));
    return {'items': items.map((item) => Json.of(item)).toList()};
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    _check();
    calls.add(('POST', path, body));
    if (path.endsWith('/reserve') || path.endsWith('/reminder')) {
      if (path.endsWith('/reserve') && reserveError != null) {
        throw ApiException(409, reserveError!);
      }
      final id = path.split('/')[2];
      final item = items.firstWhere((item) => item['id'] == id);
      item.addAll(body! as Json);
      return item;
    }
    final item = <String, Object?>{
      'id': 'new',
      'completed': false,
      ...body! as Json,
    };
    items.add(item);
    return item;
  }

  @override
  Future<Json> patch(String path, Object body) async {
    _check();
    calls.add(('PATCH', path, body));
    final item = items.firstWhere((item) => path == '/tasks/${item['id']}');
    item.addAll(body as Json);
    return item;
  }

  @override
  Future<void> delete(String path, {Object? body}) async {
    _check();
    calls.add(('DELETE', path, null));
    items.removeWhere((item) => path == '/tasks/${item['id']}');
  }
}
