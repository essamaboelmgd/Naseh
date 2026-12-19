import 'dart:typed_data';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/capture/native_capture_bridge.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('app.naseh/capture');
  const bridge = NativeCaptureBridge();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;

  tearDown(() => messenger.setMockMethodCallHandler(channel, null));

  test('voice passes locale and returns editable text', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'transcribeVoice');
      expect(call.arguments, {'locale': 'ar-EG'});
      return '  دفعت ١٠٠ جنيه  ';
    });
    expect(await bridge.transcribeVoice(), 'دفعت ١٠٠ جنيه');
  });

  test('receipt camera or picker cancellation returns null', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'recognizeReceipt');
      return null;
    });
    expect(await bridge.recognizeReceipt(), isNull);
  });

  test('empty receipt OCR returns null', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'recognizeReceipt');
      return '  ';
    });
    expect(await bridge.recognizeReceipt(), isNull);
  });

  test('receipt OCR returns review text regardless of image source', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'recognizeReceipt');
      expect(call.arguments, isNull);
      return '  Total EGP 150  ';
    });
    expect(await bridge.recognizeReceipt(), 'Total EGP 150');
  });

  test(
    'receipt camera permission denial is distinct from cancellation',
    () async {
      messenger.setMockMethodCallHandler(channel, (call) async {
        expect(call.method, 'recognizeReceipt');
        throw PlatformException(code: 'permission_denied');
      });
      await expectLater(
        bridge.recognizeReceipt(),
        throwsA(
          isA<PlatformException>().having(
            (e) => e.code,
            'code',
            'permission_denied',
          ),
        ),
      );
    },
  );

  test('shared text is pulled explicitly', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'takeSharedText');
      return 'EGP 100';
    });
    expect(await bridge.takeSharedText(), 'EGP 100');
  });

  test(
    'bank scan forwards one exact sender and decodes transient rows',
    () async {
      messenger.setMockMethodCallHandler(channel, (call) async {
        expect(call.method, 'readBankMessages');
        expect(call.arguments, {'sender': 'TESTBANK'});
        return [
          {
            'id': '31',
            'sender': 'TESTBANK',
            'body': 'Purchase EGP 150',
            'receivedAt': 1760000000000,
          },
        ];
      });
      final messages = (await bridge.readBankMessages('TESTBANK'))!;
      expect(messages, hasLength(1));
      expect(messages.single.id, '31');
      expect(messages.single.sender, 'TESTBANK');
      expect(messages.single.body, 'Purchase EGP 150');
      expect(messages.single.receivedAt.isUtc, isTrue);
      expect(messages.single.receivedAt.millisecondsSinceEpoch, 1760000000000);
    },
  );

  test(
    'bank scan distinguishes cancellation from no matching messages',
    () async {
      messenger.setMockMethodCallHandler(channel, (_) async => null);
      expect(await bridge.readBankMessages('TESTBANK'), isNull);
      messenger.setMockMethodCallHandler(channel, (_) async => []);
      expect(await bridge.readBankMessages('TESTBANK'), isEmpty);
    },
  );

  test('restricted SMS permission and invalid sender are surfaced', () async {
    for (final code in ['permission_denied', 'invalid_sender', 'busy']) {
      messenger.setMockMethodCallHandler(channel, (_) async {
        throw PlatformException(code: code);
      });
      await expectLater(
        bridge.readBankMessages('TESTBANK'),
        throwsA(isA<PlatformException>().having((e) => e.code, 'code', code)),
      );
    }
  });

  test(
    'bank scan unavailable on platforms without the Android reader',
    () async {
      await expectLater(
        bridge.readBankMessages('TESTBANK'),
        throwsA(
          isA<PlatformException>().having((e) => e.code, 'code', 'unavailable'),
        ),
      );
    },
  );

  test('permission denial remains distinguishable from cancellation', () async {
    messenger.setMockMethodCallHandler(channel, (_) async {
      throw PlatformException(code: 'permission_denied');
    });
    await expectLater(
      bridge.transcribeVoice(),
      throwsA(
        isA<PlatformException>().having(
          (e) => e.code,
          'code',
          'permission_denied',
        ),
      ),
    );
  });

  test('statement picker returns a bounded file for explicit review', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'pickStatement');
      return {
        'name': 'bank.csv',
        'format': 'CSV',
        'bytes': Uint8List.fromList([1, 2, 3]),
      };
    });
    final file = (await bridge.pickStatement())!;
    expect(file.name, 'bank.csv');
    expect(file.format, 'CSV');
    expect(file.bytes, [1, 2, 3]);
  });

  test('statement picker rejects unsupported files', () async {
    messenger.setMockMethodCallHandler(channel, (_) async {
      return {'name': 'bank.exe', 'format': 'EXE', 'bytes': Uint8List(1)};
    });
    await expectLater(
      bridge.pickStatement(),
      throwsA(isA<PlatformException>()),
    );
  });

  test('unsupported platforms return an unavailable error', () async {
    await expectLater(
      bridge.recognizeReceipt(),
      throwsA(
        isA<PlatformException>().having((e) => e.code, 'code', 'unavailable'),
      ),
    );
  });
}
