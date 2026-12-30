import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

/// A person's place on the waitlist.
class WaitlistPlace {
  const WaitlistPlace({
    required this.position,
    this.founder = false,
    this.alreadyJoined = false,
  });

  factory WaitlistPlace.fromJson(Map<String, Object?> json) => WaitlistPlace(
    position: json['position']! as int,
    founder: json['founder'] == true,
    alreadyJoined: json['alreadyJoined'] == true,
  );

  final int position;

  /// One of the first people, who get the founding-member offer.
  final bool founder;

  /// The number or email was on the list before this request.
  final bool alreadyJoined;
}

class WaitlistRepository {
  WaitlistRepository(this._api);

  final ApiClient _api;

  /// Whether the server is in waitlist mode, so new phone numbers cannot sign up.
  Future<bool> isWaitlistMode() async {
    final body = await _api.get('/public/launch');
    return body['waitlist'] == true;
  }

  /// Whether people can add stocks and stock price alerts yet.
  Future<bool> areStocksOpen() async {
    final body = await _api.get('/public/launch');
    return body['stocks'] == true;
  }

  /// Adds the person to the waitlist and returns their place. Joining again
  /// with the same number or email returns the same place.
  Future<WaitlistPlace> join({
    required String name,
    required String phone,
    required String email,
    required String governorate,
  }) async {
    final body = await _api.post('/waitlist', {
      'name': name,
      'phone': phone,
      'email': email,
      'governorate': governorate,
      'source': 'mobile',
    });
    return WaitlistPlace.fromJson(body);
  }
}

final waitlistRepositoryProvider = Provider<WaitlistRepository>(
  (ref) => WaitlistRepository(ref.watch(apiClientProvider)),
);
