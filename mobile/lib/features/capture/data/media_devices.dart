import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:record/record.dart';

const receiptMaxSide = 1600.0;
const receiptJpegQuality = 85;

/// Captures PCM audio in memory. Nothing is written to disk.
abstract class PcmRecorder {
  Future<bool> ensurePermission();
  Future<Stream<Uint8List>> start();
  Future<void> stop();
  Future<void> dispose();
}

class DevicePcmRecorder implements PcmRecorder {
  final _recorder = AudioRecorder();

  @override
  Future<bool> ensurePermission() => _recorder.hasPermission();

  @override
  Future<Stream<Uint8List>> start() => _recorder.startStream(
    const RecordConfig(
      encoder: AudioEncoder.pcm16bits,
      sampleRate: 16000,
      numChannels: 1,
    ),
  );

  @override
  Future<void> stop() async {
    await _recorder.stop();
  }

  @override
  Future<void> dispose() => _recorder.dispose();
}

enum PhotoSource { camera, gallery }

/// Returns the photo bytes, downscaled for upload, or null when cancelled.
abstract class ReceiptPhotos {
  Future<Uint8List?> pick(PhotoSource source);
}

class DeviceReceiptPhotos implements ReceiptPhotos {
  final _picker = ImagePicker();

  @override
  Future<Uint8List?> pick(PhotoSource source) async {
    final file = await _picker.pickImage(
      source: source == PhotoSource.camera
          ? ImageSource.camera
          : ImageSource.gallery,
      maxWidth: receiptMaxSide,
      maxHeight: receiptMaxSide,
      imageQuality: receiptJpegQuality,
    );
    return file?.readAsBytes();
  }
}

/// A new recorder per recording, so each one can be disposed with its sheet.
final pcmRecorderFactoryProvider = Provider<PcmRecorder Function()>(
  (ref) => DevicePcmRecorder.new,
);

final receiptPhotosProvider = Provider<ReceiptPhotos>(
  (ref) => DeviceReceiptPhotos(),
);
