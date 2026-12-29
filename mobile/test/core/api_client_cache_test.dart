import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/response_cache.dart';

import '../helpers.dart';

/// Answers with [status], or drops the connection when it is null.
class _Server implements HttpClientAdapter {
  int? status = 200;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final code = status;
    if (code == null) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'no network',
      );
    }
    return ResponseBody.fromString(
      jsonEncode({'value': code}),
      code,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late _Server server;
  late ApiClient client;

  setUp(() {
    server = _Server();
    final dio = Dio(BaseOptions(baseUrl: 'http://api.test/v1'))
      ..httpClientAdapter = server;
    client = ApiClient(
      dio,
      owner: () => 'user-1',
      cache: ResponseCache(MemorySecureStore()),
    );
  });

  Future<void> loadOnce() async {
    await client.get('/accounts');
    await Future<void>.delayed(Duration.zero);
  }

  for (final status in [null, 502, 503]) {
    test('shows the saved answer when the server gives $status', () async {
      await loadOnce();
      server.status = status;
      expect(await client.get('/accounts'), {'value': 200});
    });
  }

  for (final status in [401, 404, 429, 500]) {
    test('does not hide a $status behind an old answer', () async {
      await loadOnce();
      server.status = status;
      await expectLater(
        client.get('/accounts'),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', status)),
      );
    });
  }

  test('reports no connection when nothing was saved', () async {
    server.status = null;
    await expectLater(
      client.get('/accounts'),
      throwsA(isA<ApiException>().having((e) => e.isUnreachable, 'down', true)),
    );
  });
}
