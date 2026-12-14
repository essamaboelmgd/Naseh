import 'dart:convert';
import 'dart:isolate';
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';

/// PBKDF2-HMAC-SHA256. A stored PIN looks like `v1$<iterations>$<salt>$<hash>` (base64).
class PinHasher {
  const PinHasher({this.iterations = 120000});

  final int iterations;

  Future<String> hash(String pin) async {
    final random = Random.secure();
    final salt = Uint8List.fromList(
      List.generate(16, (_) => random.nextInt(256)),
    );
    final digest = await _derive(pin, salt, iterations);
    return 'v1\$$iterations\$${base64Encode(salt)}\$${base64Encode(digest)}';
  }

  Future<bool> verify(String pin, String stored) async {
    final parts = stored.split(r'$');
    if (parts.length != 4 || parts[0] != 'v1') return false;
    final rounds = int.tryParse(parts[1]);
    if (rounds == null) return false;
    final expected = base64Decode(parts[3]);
    final actual = await _derive(pin, base64Decode(parts[2]), rounds);
    return _constantTimeEquals(actual, expected);
  }

  static Future<Uint8List> _derive(String pin, Uint8List salt, int rounds) =>
      Isolate.run(() => pbkdf2(utf8.encode(pin), salt, rounds));

  static bool _constantTimeEquals(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }
    return diff == 0;
  }
}

/// One 32-byte block, which is all a SHA-256 key needs.
Uint8List pbkdf2(List<int> password, List<int> salt, int rounds) {
  final hmac = Hmac(sha256, password);
  var block = hmac.convert([...salt, 0, 0, 0, 1]).bytes;
  final result = Uint8List.fromList(block);
  for (var round = 1; round < rounds; round++) {
    block = hmac.convert(block).bytes;
    for (var i = 0; i < result.length; i++) {
      result[i] ^= block[i];
    }
  }
  return result;
}
