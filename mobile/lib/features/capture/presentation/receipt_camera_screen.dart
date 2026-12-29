import 'dart:typed_data';

import 'package:camera/camera.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../data/media_devices.dart';

String _text(BuildContext context, String arabic, String english) =>
    Localizations.localeOf(context).languageCode == 'en' ? english : arabic;

abstract class ReceiptCameraDevice {
  Future<void> initialize();
  Widget preview();
  Future<Uint8List> takePicture();
  Future<void> setFlash(bool on);
  Future<void> dispose();
}

class DeviceReceiptCamera implements ReceiptCameraDevice {
  CameraController? _controller;

  @override
  Future<void> initialize() async {
    final cameras = await availableCameras();
    if (cameras.isEmpty) throw CameraException('no_camera', 'No camera');
    final back = cameras
        .where((camera) => camera.lensDirection == CameraLensDirection.back)
        .firstOrNull;
    final controller = CameraController(
      back ?? cameras.first,
      ResolutionPreset.high,
      enableAudio: false,
    );
    _controller = controller;
    await controller.initialize();
  }

  @override
  Widget preview() => CameraPreview(_controller!);

  @override
  Future<Uint8List> takePicture() async =>
      (await _controller!.takePicture()).readAsBytes();

  @override
  Future<void> setFlash(bool on) =>
      _controller!.setFlashMode(on ? FlashMode.torch : FlashMode.off);

  @override
  Future<void> dispose() async {
    final controller = _controller;
    _controller = null;
    try {
      await controller?.dispose();
    } on CameraException {
      // The platform may already have released a controller during permission loss.
    }
  }
}

final receiptCameraFactoryProvider = Provider<ReceiptCameraDevice Function()>(
  (ref) => DeviceReceiptCamera.new,
);

class ReceiptCameraScreen extends ConsumerStatefulWidget {
  const ReceiptCameraScreen({super.key});

  @override
  ConsumerState<ReceiptCameraScreen> createState() =>
      _ReceiptCameraScreenState();
}

class _ReceiptCameraScreenState extends ConsumerState<ReceiptCameraScreen>
    with WidgetsBindingObserver {
  ReceiptCameraDevice? _camera;
  bool _ready = false;
  bool _busy = false;
  bool _flash = false;
  bool _flashAvailable = true;
  String? _error;
  bool _permissionDenied = false;

  /// Whether the user went out of the app, such as to its settings. The
  /// permission dialog only makes the app inactive, and must not ask again.
  bool _left = false;
  int _generation = 0;
  Future<void>? _disposing;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initialize();
  }

  Future<void> _initialize() async {
    final generation = ++_generation;
    try {
      await _disposing;
    } catch (_) {
      // A failed platform release must not prevent a fresh camera attempt.
    }
    if (!mounted || generation != _generation) return;
    final camera = ref.read(receiptCameraFactoryProvider)();
    _camera = camera;
    try {
      await camera.initialize();
      if (!mounted || generation != _generation) return;
      setState(() {
        _ready = true;
        _error = null;
        _permissionDenied = false;
        _flash = false;
        _flashAvailable = true;
      });
    } on CameraException catch (error) {
      if (!mounted || generation != _generation) return;
      _camera = null;
      _disposing = camera.dispose();
      setState(() {
        _permissionDenied =
            error.code.toLowerCase().contains('accessdenied') ||
            error.code.toLowerCase().contains('permission');
        _error = _permissionDenied
            ? _text(
                context,
                'إذن الكاميرا مرفوض. افتح إعدادات التطبيق أو اختار صورة من المعرض.',
                'Camera permission is denied. Open app settings or choose a photo from the gallery.',
              )
            : _text(
                context,
                'مفيش كاميرا متاحة على الجهاز. اختار صورة من المعرض.',
                'No camera is available. Choose a photo from the gallery.',
              );
      });
    } catch (_) {
      if (!mounted || generation != _generation) return;
      _camera = null;
      _disposing = camera.dispose();
      setState(
        () => _error = _text(
          context,
          'مقدرناش نفتح الكاميرا. اختار صورة من المعرض.',
          'Could not open the camera. Choose a photo from the gallery.',
        ),
      );
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final left = state == AppLifecycleState.paused;
    if (left) _left = true;
    if (left || (state == AppLifecycleState.inactive && _ready)) {
      ++_generation;
      final camera = _camera;
      _camera = null;
      if (mounted) setState(() => _ready = false);
      _disposing = camera?.dispose();
    } else if (state == AppLifecycleState.resumed) {
      if (_camera == null && (_error == null || _left)) _initialize();
      _left = false;
    }
  }

  @override
  void dispose() {
    ++_generation;
    WidgetsBinding.instance.removeObserver(this);
    _camera?.dispose();
    super.dispose();
  }

  Future<void> _gallery() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final bytes = await ref
          .read(receiptPhotosProvider)
          .pick(PhotoSource.gallery);
      if (mounted && bytes != null) Navigator.pop(context, bytes);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = _text(
            context,
            'مقدرناش نفتح المعرض. جرّب تاني.',
            'Could not open the gallery. Try again.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _shutter() async {
    if (_busy || !_ready) return;
    setState(() => _busy = true);
    try {
      final bytes = await _camera!.takePicture();
      if (mounted) Navigator.pop(context, bytes);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = _text(
            context,
            'مقدرناش نصوّر. جرّب تاني أو اختار من المعرض.',
            'Could not take a photo. Try again or choose one from the gallery.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _toggleFlash() async {
    try {
      await _camera!.setFlash(!_flash);
      if (mounted) setState(() => _flash = !_flash);
    } catch (_) {
      if (mounted) setState(() => _flashAvailable = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final overPhoto = IconButton.styleFrom(backgroundColor: palette.surface);
    return Scaffold(
      backgroundColor: palette.canvas,
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (_ready) Center(child: _camera!.preview()),
            if (!_ready && _error == null)
              const Center(child: CircularProgressIndicator()),
            if (_error != null)
              Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _error!,
                        textAlign: TextAlign.center,
                        style: NasehType.bodyStrong,
                      ),
                      if (_permissionDenied)
                        TextButton(
                          onPressed: () =>
                              const NativeCaptureBridge().openAppSettings(),
                          child: Text(
                            _text(
                              context,
                              'افتح إعدادات التطبيق',
                              'Open app settings',
                            ),
                          ),
                        ),
                      TextButton(
                        onPressed: _gallery,
                        child: Text(
                          _text(
                            context,
                            'اختار من المعرض',
                            'Choose from gallery',
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            PositionedDirectional(
              top: 8,
              start: 16,
              child: IconButton(
                style: overPhoto,
                tooltip: _text(context, 'اقفل', 'Close'),
                onPressed: () => Navigator.pop(context),
                icon: const LucideIcon(Lucide.close),
              ),
            ),
            if (_ready && _flashAvailable)
              PositionedDirectional(
                top: 8,
                end: 16,
                child: IconButton(
                  style: overPhoto,
                  tooltip: _text(context, 'الفلاش', 'Flash'),
                  onPressed: _toggleFlash,
                  icon: Icon(
                    _flash ? Icons.flash_on : Icons.flash_off,
                    color: palette.ink,
                  ),
                ),
              ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 24,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  IconButton(
                    style: overPhoto,
                    tooltip: _text(
                      context,
                      'اختار من المعرض',
                      'Choose from gallery',
                    ),
                    onPressed: _busy ? null : _gallery,
                    icon: const LucideIcon(Lucide.upload, size: 28),
                  ),
                  Semantics(
                    button: true,
                    label: _text(context, 'صوّر الإيصال', 'Take receipt photo'),
                    child: InkWell(
                      onTap: _ready && !_busy ? _shutter : null,
                      customBorder: const CircleBorder(),
                      child: Container(
                        width: 76,
                        height: 76,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: palette.surface,
                          border: Border.all(color: palette.ink, width: 4),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 48),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
