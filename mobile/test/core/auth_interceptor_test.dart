import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/token_store.dart';

import '../helpers.dart';

/// Fake server: `/me` needs the current access token, `/auth/refresh` rotates it.
class FakeServer implements HttpClientAdapter {
  String validToken = 'access-2';
  bool refreshWorks = true;
  bool staleCurrency = false;
  bool suspended = false;
  int refreshCalls = 0;
  final seenTokens = <String?>[];

  /// Runs while a request is on its way.
  Future<void> Function()? onRequest;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path == '/auth/refresh') {
      refreshCalls++;
      if (!refreshWorks) {
        return _json(401, {
          'error': {'code': 'UNAUTHORIZED', 'message': 'no'},
        });
      }
      return _json(200, {
        'accessToken': validToken,
        'refreshToken': 'refresh-2',
      });
    }
    final token = (options.headers['Authorization'] as String?)?.replaceFirst(
      'Bearer ',
      '',
    );
    seenTokens.add(token);
    await onRequest?.call();
    if (suspended) {
      return _json(403, {
        'error': {'code': 'ACCOUNT_SUSPENDED', 'message': 'suspended'},
      });
    }
    if (staleCurrency) {
      return _json(409, {
        'error': {
          'code': 'CONFLICT',
          'message': 'Currency changed',
          'details': {'reason': 'STALE_CURRENCY'},
        },
      });
    }
    if (token != validToken) {
      return _json(401, {
        'error': {'code': 'UNAUTHORIZED', 'message': 'expired'},
      });
    }
    return _json(200, {'ok': true});
  }

  ResponseBody _json(int status, Object body) => ResponseBody.fromString(
    jsonEncode(body),
    status,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );

  @override
  void close({bool force = false}) {}
}

void main() {
  late FakeServer server;
  late MemorySecureStore storage;
  late TokenStore tokens;
  late ApiClient api;

  setUp(() async {
    server = FakeServer();
    storage = MemorySecureStore();
    tokens = TokenStore(storage);
    await tokens.save(accessToken: 'access-1', refreshToken: 'refresh-1');

    final dio = Dio(apiOptions('http://test'))..httpClientAdapter = server;
    final refreshDio = Dio(apiOptions('http://test'))
      ..httpClientAdapter = server;
    dio.interceptors.add(AuthInterceptor(tokens, dio, refreshDio));
    api = ApiClient(dio);
  });

  test('refreshes an expired token once and replays the request', () async {
    expect(await api.get('/me'), {'ok': true});
    expect(server.seenTokens, ['access-1', 'access-2']);
    expect(tokens.accessToken, 'access-2');
    expect(await storage.read('naseh.refreshToken'), 'refresh-2');
  });

  test('keeps the form revision when tokens refresh', () async {
    String token(int revision) {
      final payload = base64Url.encode(
        utf8.encode(jsonEncode({'currencyRevision': revision})),
      );
      return 'header.$payload.signature';
    }

    await tokens.clear();
    await tokens.save(accessToken: token(2));
    await tokens.save(accessToken: token(3));
    expect(tokens.currencyRevision, 2);
    await tokens.clear();
    expect(tokens.currencyRevision, isNull);
  });

  test('a request never leaves with the next user\'s session', () async {
    String token(String user) =>
        'header.${base64Url.encode(utf8.encode(jsonEncode({'sub': user})))}.signature';
    final next = token('22222222-2222-4222-8222-222222222222');
    await tokens.save(
      accessToken: token('11111111-1111-4111-8111-111111111111'),
    );
    server
      ..validToken = next
      ..onRequest = () async {
        server.onRequest = null;
        await tokens.clear();
        await tokens.save(accessToken: next, refreshToken: 'refresh-b');
      };

    await expectLater(
      api.post('/sync/transactions', {'mutationId': 'a'}),
      throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)),
    );
    expect(server.seenTokens, [token('11111111-1111-4111-8111-111111111111')]);
    expect(tokens.accessToken, next);
  });

  test('an unknown sender is not replaced by the next user', () async {
    server.onRequest = () async {
      server.onRequest = null;
      await tokens.clear();
      await tokens.save(accessToken: 'access-2', refreshToken: 'refresh-b');
    };

    await expectLater(
      api.post('/sync/transactions', {'mutationId': 'a'}),
      throwsA(isA<ApiException>()),
    );
    expect(server.seenTokens, ['access-1']);
  });

  test('parallel requests share one refresh', () async {
    await Future.wait([api.get('/me'), api.get('/me'), api.get('/me')]);
    expect(server.refreshCalls, 1);
  });

  test(
    'refreshes a stale currency session without replaying the write',
    () async {
      server.staleCurrency = true;
      await expectLater(
        api.patch('/me', {'currency': 'USD'}),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', 409)),
      );
      expect(server.seenTokens, ['access-1']);
      expect(server.refreshCalls, 1);
      expect(tokens.accessToken, 'access-2');
    },
  );

  test('ends the session of a suspended account and remembers why', () async {
    server.suspended = true;
    final expired = expectLater(tokens.expired, emits(null));

    await expectLater(
      api.get('/me'),
      throwsA(isA<ApiException>().having((e) => e.status, 'status', 403)),
    );
    await expired;
    expect(tokens.suspended, isTrue);
    expect(await storage.read('naseh.refreshToken'), isNull);

    await tokens.save(accessToken: 'access-3', refreshToken: 'refresh-3');
    expect(tokens.suspended, isFalse);
  });

  test('ends the session when the refresh token is rejected', () async {
    server.refreshWorks = false;
    final expired = expectLater(tokens.expired, emits(null));

    await expectLater(
      api.get('/me'),
      throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)),
    );
    await expired;
    expect(await storage.read('naseh.refreshToken'), isNull);
  });
}
