import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

class WaitlistRepository {
  WaitlistRepository(this._api);

  final ApiClient _api;

  /// Whether the server is in waitlist mode, so new phone numbers cannot sign up.
  Future<bool> isWaitlistMode() async {
    final body = await _api.get('/public/launch');
    return body['waitlist'] == true;
  }

  /// Adds the person to the waitlist and returns their position. Joining again
  /// with the same number returns the same position.
  Future<int> join({
    required String name,
    required String phone,
    String? email,
  }) async {
    final body = await _api.post('/waitlist', {
      'name': name,
      'phone': phone,
      if (email != null && email.isNotEmpty) 'email': email,
      'source': 'mobile',
    });
    return body['position']! as int;
  }
}

final waitlistRepositoryProvider = Provider<WaitlistRepository>(
  (ref) => WaitlistRepository(ref.watch(apiClientProvider)),
);
