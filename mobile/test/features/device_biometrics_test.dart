import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:local_auth/local_auth.dart';
import 'package:naseh/features/lock/data/biometrics.dart';

class _MissingPluginAuth implements LocalAuthentication {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw MissingPluginException('no local_auth on this platform');
}

void main() {
  group('DeviceBiometrics without the plugin', () {
    final biometrics = DeviceBiometrics(auth: _MissingPluginAuth());

    test('reports biometrics as unavailable instead of throwing', () async {
      expect(await biometrics.isAvailable(), isFalse);
    });

    test('fails authentication instead of throwing', () async {
      expect(await biometrics.authenticate(), isFalse);
    });
  });
}
