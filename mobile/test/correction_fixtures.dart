import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';

/// Remembers each write, and refuses it when [refuse] is set.
class RecordingApi extends ApiClient {
  RecordingApi([this.answers = const {}]) : super(Dio());

  final Map<String, Json> answers;
  final writes = <(String, String, Object?)>[];
  ApiException? refuse;

  void _write(String method, String path, Object? body) {
    final error = refuse;
    if (error != null) throw error;
    writes.add((method, path, body));
  }

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async =>
      answers[path]!;

  @override
  Future<Json> patch(String path, Object body) async {
    _write('PATCH', path, body);
    return const {};
  }

  @override
  Future<void> delete(String path, {Object? body}) async =>
      _write('DELETE', path, body);
}

ApiException refusal(String reason, {String? field}) =>
    ApiException(409, 'CONFLICT', {'reason': reason, 'field': ?field});

void useLargeText(WidgetTester tester) {
  tester.platformDispatcher.textScaleFactorTestValue = 2;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}
