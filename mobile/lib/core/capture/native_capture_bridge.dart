import 'package:flutter/services.dart';

/// A file explicitly selected by the user. Its bytes remain in memory until
/// the user chooses to send them for statement extraction.
class StatementFile {
  const StatementFile({
    required this.name,
    required this.format,
    required this.bytes,
  });

  final String name;
  final String format;
  final Uint8List bytes;
}

/// A transient SMS selected by an explicit Android sender scan.
class BankSmsMessage {
  const BankSmsMessage({
    required this.id,
    required this.sender,
    required this.body,
    required this.receivedAt,
  });

  final String id;
  final String sender;
  final String body;
  final DateTime receivedAt;

  factory BankSmsMessage.fromPlatform(Map<Object?, Object?> data) =>
      BankSmsMessage(
        id: data['id'] as String,
        sender: data['sender'] as String,
        body: data['body'] as String,
        receivedAt: DateTime.fromMillisecondsSinceEpoch(
          data['receivedAt'] as int,
          isUtc: true,
        ),
      );
}

/// Returns transient text for user review. No capture is submitted by this bridge.
class NativeCaptureBridge {
  const NativeCaptureBridge();

  static const _methods = MethodChannel('app.naseh/capture');
  static const _events = EventChannel('app.naseh/capture/shared');
  static final _sharedEvents = _events.receiveBroadcastStream().map<void>(
    (_) {},
  );

  Future<String?> transcribeVoice({String locale = 'ar-EG'}) =>
      _text('transcribeVoice', {'locale': locale});

  /// Asks the user to take a photo or choose an image, then returns OCR text.
  Future<String?> recognizeReceipt() => _text('recognizeReceipt');

  Future<StatementFile?> pickStatement() async {
    try {
      final file = await _methods.invokeMapMethod<String, Object?>(
        'pickStatement',
      );
      if (file == null) return null;
      final name = file['name'];
      final format = file['format'];
      final bytes = file['bytes'];
      if (name is! String ||
          format is! String ||
          bytes is! Uint8List ||
          !const {'CSV', 'PDF', 'XLSX'}.contains(format) ||
          bytes.length > 4 * 1024 * 1024) {
        throw PlatformException(code: 'unsupported_file');
      }
      return StatementFile(name: name, format: format, bytes: bytes);
    } on MissingPluginException {
      throw PlatformException(code: 'unavailable');
    }
  }

  /// Asks for consent to read up to 50 newest Android inbox messages from an
  /// exact sender. Null indicates cancellation; an empty list means no match.
  Future<List<BankSmsMessage>?> readBankMessages(String sender) async {
    try {
      final messages = await _methods.invokeListMethod<Map<Object?, Object?>>(
        'readBankMessages',
        {'sender': sender},
      );
      return messages?.map(BankSmsMessage.fromPlatform).toList(growable: false);
    } on MissingPluginException {
      throw PlatformException(code: 'unavailable');
    }
  }

  /// Opens this app's system settings page. False when it could not open.
  Future<bool> openAppSettings() async {
    try {
      return await _methods.invokeMethod<bool>('openAppSettings') ?? false;
    } on MissingPluginException {
      return false;
    }
  }

  /// Consumes the oldest explicitly shared text, if available.
  Future<String?> takeSharedText() => _text('takeSharedText');

  /// Subscribe before draining pending text on launch or resume.
  Stream<void> get sharedTextAvailable => _sharedEvents;

  Future<String?> _text(String method, [Map<String, String>? arguments]) async {
    try {
      final text = await _methods.invokeMethod<String>(method, arguments);
      if (text == null || text.trim().isEmpty) return null;
      return text.trim();
    } on MissingPluginException {
      throw PlatformException(code: 'unavailable');
    }
  }
}
