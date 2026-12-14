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
  int refreshCalls = 0;
  final seenTokens = <String?>[];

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

  test('parallel requests share one refresh', () async {
    await Future.wait([api.get('/me'), api.get('/me'), api.get('/me')]);
    expect(server.refreshCalls, 1);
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
