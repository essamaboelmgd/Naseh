import '../../../core/network/api_client.dart' show Json;

Json jsonMap(Object? value) => value! as Json;

List<T> jsonList<T>(Object? value, T Function(Json json) parse) =>
    (value! as List<Object?>)
        .map((item) => parse(jsonMap(item)))
        .toList(growable: false);

/// Like [jsonList], but a missing key reads as an empty list.
List<T> jsonListOrEmpty<T>(Object? value, T Function(Json json) parse) =>
    value == null ? const [] : jsonList(value, parse);
