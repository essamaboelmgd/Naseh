import '../../core/network/api_client.dart';

class NativePushApi {
  NativePushApi(this._api);
  final ApiClient _api;

  Future<bool> configured() async =>
      (await _api.get('/push/native'))['configured'] == true;

  Future<void> subscribe(String token, String platform) async {
    await _api.post('/push/native/subscribe', {
      'token': token,
      'platform': platform,
    });
  }

  Future<void> unsubscribe(String token) async {
    await _api.post('/push/native/unsubscribe', {'token': token});
  }
}
