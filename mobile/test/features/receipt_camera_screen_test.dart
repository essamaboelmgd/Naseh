import 'dart:typed_data';

import 'package:camera/camera.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/capture/data/media_devices.dart';
import 'package:naseh/features/capture/presentation/receipt_camera_screen.dart';

import '../helpers.dart';

class _Camera implements ReceiptCameraDevice {
  _Camera({this.denied = false});

  final bool denied;

  @override
  Future<void> initialize() async {
    if (denied) throw CameraException('CameraAccessDenied', 'Denied');
  }

  @override
  Widget preview() => const ColoredBox(color: Colors.black);

  @override
  Future<Uint8List> takePicture() async => Uint8List.fromList([1]);

  @override
  Future<void> setFlash(bool on) async {}

  @override
  Future<void> dispose() async {}
}

class _Gallery implements ReceiptPhotos {
  int picks = 0;

  @override
  Future<Uint8List?> pick(PhotoSource source) async {
    expect(source, PhotoSource.gallery);
    picks++;
    return Uint8List.fromList([2]);
  }
}

void main() {
  testWidgets('gallery returns the selected image', (tester) async {
    final gallery = _Gallery();
    await tester.pumpWidget(
      testApp(
        const ReceiptCameraScreen(),
        overrides: [
          receiptCameraFactoryProvider.overrideWithValue(() => _Camera()),
          receiptPhotosProvider.overrideWithValue(gallery),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('اختار من المعرض'));
    await tester.pumpAndSettle();
    expect(gallery.picks, 1);
  });

  testWidgets('denied permission offers settings and gallery', (tester) async {
    final gallery = _Gallery();
    await tester.pumpWidget(
      testApp(
        const ReceiptCameraScreen(),
        overrides: [
          receiptCameraFactoryProvider.overrideWithValue(
            () => _Camera(denied: true),
          ),
          receiptPhotosProvider.overrideWithValue(gallery),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('إذن الكاميرا مرفوض'), findsOneWidget);
    expect(find.text('افتح إعدادات التطبيق'), findsOneWidget);
    await tester.tap(find.text('اختار من المعرض').first);
    await tester.pumpAndSettle();
    expect(gallery.picks, 1);
  });

  testWidgets('a refusal is not asked again until the user leaves the app', (
    tester,
  ) async {
    var asked = 0;
    void become(List<AppLifecycleState> states) =>
        states.forEach(tester.binding.handleAppLifecycleStateChanged);
    await tester.pumpWidget(
      testApp(
        const ReceiptCameraScreen(),
        overrides: [
          receiptCameraFactoryProvider.overrideWithValue(() {
            asked++;
            return _Camera(denied: true);
          }),
        ],
      ),
    );
    await tester.pumpAndSettle();

    become([AppLifecycleState.inactive, AppLifecycleState.resumed]);
    await tester.pumpAndSettle();
    expect(asked, 1);

    become([
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]);
    await tester.pumpAndSettle();
    expect(asked, 2);
  });
}
