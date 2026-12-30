import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../storage/secure_store.dart';
import 'api_exception.dart';
import 'connection_state.dart';
import 'financial_keys.dart';
import 'response_cache.dart';
import 'token_store.dart';

typedef Json = Map<String, Object?>;

// Test clients can implement ApiClient without owning a network transport.
final _keysByClient = Expando<FinancialKeys>();

/// Thin JSON client for the Naseh API. Every failure surfaces as [ApiException].
class ApiClient {
  ApiClient(
    this._dio, {
    SecureStore? store,
    String? Function()? owner,
    ResponseCache? cache,
    ConnectionController? connection,
  }) : _financialKeys = FinancialKeys(store: store, owner: owner),
       _cache = cache,
       _connection = connection,
       _owner = owner {
    _keysByClient[this] = _financialKeys;
  }

  final Dio _dio;
  final FinancialKeys _financialKeys;
  final ResponseCache? _cache;
  final ConnectionController? _connection;
  final String? Function()? _owner;

  /// Falls back to the last saved answer while the server cannot be reached.
  ///
  /// The answer belongs to whoever asked: if someone else has signed in since,
  /// it is neither shown nor saved for them.
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    final cache = _cache;
    final owner = _owner?.call();
    try {
      final body = await _send(
        () => _dio.get<Object?>(path, queryParameters: query),
      );
      if (owner != null && owner != _owner?.call()) {
        throw const ApiException.network();
      }
      if (cache != null && owner != null) {
        unawaited(cache.save(owner, path, query, body));
      }
      return body;
    } on ApiException catch (error) {
      if (!error.isUnreachable || cache == null || owner == null) rethrow;
      if (owner != _owner?.call()) rethrow;
      final saved = await cache.read(owner, path, query);
      if (saved == null) rethrow;
      _connection?.showCached(saved.savedAt);
      return saved.body;
    }
  }

  Future<Json> post(String path, [Object? body]) async {
    if (!isFinancialAction(path)) {
      return _send(
        () => _dio.post<Object?>(path, data: body ?? const <String, Object?>{}),
      );
    }
    final identity = _financialKeys.identity(path, body);
    final key = await _financialKeys.keyFor(identity);
    try {
      final result = await _send(
        () => _dio.post<Object?>(
          path,
          data: body ?? const <String, Object?>{},
          options: Options(headers: {'Idempotency-Key': key}),
        ),
      );
      await _financialKeys.complete(identity, key);
      return result;
    } on ApiException catch (error) {
      if (error.status >= 400 &&
          error.status < 500 &&
          error.status != 401 &&
          error.status != 403 &&
          error.status != 408 &&
          error.status != 429) {
        await _financialKeys.complete(identity, key);
      }
      rethrow;
    }
  }

  Future<Json> put(String path, Object body) =>
      _send(() => _dio.put<Object?>(path, data: body));

  Future<Json> patch(String path, Object body) =>
      _send(() => _dio.patch<Object?>(path, data: body));

  Future<void> delete(String path, {Object? body}) =>
      _send(() => _dio.delete<Object?>(path, data: body));

  Future<Json> _send(Future<Response<Object?>> Function() request) async {
    try {
      final response = await request();
      _connection?.online();
      final data = response.data;
      return data is Map<String, Object?> ? data : const {};
    } on DioException catch (error) {
      final failure = toApiException(error);
      if (failure.isUnreachable) {
        _connection?.offline();
      } else {
        _connection?.online();
      }
      throw failure;
    }
  }
}

extension FinancialKeyCleanup on ApiClient {
  Future<void> clearFinancialKeys() =>
      _keysByClient[this]?.clear() ?? Future<void>.value();
}

ApiException toApiException(DioException error) {
  final response = error.response;
  if (response == null) return const ApiException.network();
  final body = response.data;
  if (body is Map<String, Object?> && body['error'] is Map<String, Object?>) {
    final payload = body['error']! as Map<String, Object?>;
    return ApiException(
      response.statusCode ?? 0,
      payload['code'] as String? ?? 'UNKNOWN',
      payload['details'] as Map<String, Object?>? ?? const {},
    );
  }
  return ApiException(response.statusCode ?? 0, 'UNKNOWN');
}

BaseOptions apiOptions(String baseUrl) => BaseOptions(
  baseUrl: '$baseUrl/v1',
  connectTimeout: const Duration(seconds: 10),
  receiveTimeout: const Duration(seconds: 20),
  contentType: Headers.jsonContentType,
  responseType: ResponseType.json,
);

/// Adds the bearer token and, on a 401, refreshes once and replays the request.
/// Queued so parallel 401s share a single refresh.
class AuthInterceptor extends QueuedInterceptor {
  AuthInterceptor(this._tokens, this._dio, this._refreshDio);

  final TokenStore _tokens;
  final Dio _dio;
  final Dio _refreshDio;

  static const _retried = 'naseh.retried';
  static const _sender = 'naseh.sender';

  @override
  Future<void> onResponse(
    Response<dynamic> response,
    ResponseInterceptorHandler handler,
  ) async {
    final options = response.requestOptions;
    final profileWrite =
        (options.method == 'PATCH' && options.path == '/me') ||
        (options.method == 'POST' && options.path == '/me/onboarding');
    final data = response.data;
    if (profileWrite &&
        options.data is Map &&
        (options.data as Map).containsKey('currency')) {
      if (data is Map && data['user'] is Map) {
        final revision = (data['user'] as Map)['currencyRevision'];
        if (revision is int && revision >= 0) {
          _tokens.currencyRevision = revision;
        }
      }
      await _refresh();
    }
    handler.next(response);
  }

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final token = _tokens.accessToken;
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    options.extra.putIfAbsent(_sender, () => _tokens.generation);
    final revision = _tokens.currencyRevision;
    if (revision != null &&
        options.method != 'GET' &&
        options.method != 'HEAD') {
      options.headers.putIfAbsent(
        'Currency-Revision',
        () => revision.toString(),
      );
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final options = err.requestOptions;
    final data = err.response?.data;
    if (err.response?.statusCode == 409 &&
        data is Map &&
        data['error'] is Map &&
        (data['error'] as Map)['details'] is Map &&
        ((data['error'] as Map)['details'] as Map)['reason'] ==
            'STALE_CURRENCY') {
      await _refresh();
      return handler.next(err);
    }
    if (_accountSuspended(err.response) &&
        !options.path.startsWith('/auth/') &&
        options.extra[_sender] == _tokens.generation) {
      await _tokens.expire(suspended: true);
      return handler.next(err);
    }
    final unauthorized = err.response?.statusCode == 401;
    if (!unauthorized ||
        options.extra[_retried] == true ||
        options.path.startsWith('/auth/')) {
      return handler.next(err);
    }

    // Someone else signed in since: their session must not carry this request.
    bool sameSession() => options.extra[_sender] == _tokens.generation;
    if (!sameSession()) return handler.next(err);

    final sentWith = options.headers['Authorization'];
    final current = _tokens.accessToken;
    final refreshedMeanwhile = current != null && sentWith != 'Bearer $current';
    if (!refreshedMeanwhile && !await _refresh()) return handler.next(err);
    if (!sameSession()) return handler.next(err);

    options
      ..extra[_retried] = true
      ..headers['Authorization'] = 'Bearer ${_tokens.accessToken}';
    try {
      handler.resolve(await _dio.fetch<Object?>(options));
    } on DioException catch (retryError) {
      handler.next(retryError);
    }
  }

  Future<bool> _refresh() async {
    final refreshToken = await _tokens.readRefreshToken();
    if (refreshToken == null) {
      await _tokens.expire();
      return false;
    }
    try {
      final response = await _refreshDio.post<Map<String, Object?>>(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );
      final body = response.data!;
      await _tokens.save(
        accessToken: body['accessToken']! as String,
        refreshToken: body['refreshToken'] as String?,
      );
      return true;
    } on DioException catch (error) {
      if (const [400, 401, 403].contains(error.response?.statusCode)) {
        await _tokens.expire(suspended: _accountSuspended(error.response));
      }
      return false;
    }
  }
}

bool _accountSuspended(Response<dynamic>? response) {
  final data = response?.data;
  return response?.statusCode == 403 &&
      data is Map &&
      data['error'] is Map &&
      (data['error'] as Map)['code'] == 'ACCOUNT_SUSPENDED';
}

final dioProvider = Provider<Dio>((ref) {
  final tokens = ref.watch(tokenStoreProvider);
  final dio = Dio(apiOptions(AppConfig.apiUrl));
  dio.interceptors.add(
    AuthInterceptor(tokens, dio, Dio(apiOptions(AppConfig.apiUrl))),
  );
  return dio;
});

final apiClientProvider = Provider<ApiClient>((ref) {
  final tokens = ref.watch(tokenStoreProvider);
  return ApiClient(
    ref.watch(dioProvider),
    store: ref.watch(secureStoreProvider),
    owner: () => tokens.ownerId,
    cache: ref.watch(responseCacheProvider),
    connection: ref.read(connectionProvider.notifier),
  );
});
