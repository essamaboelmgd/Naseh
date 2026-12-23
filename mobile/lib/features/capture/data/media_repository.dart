import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'capture_models.dart';

typedef MediaPost = Future<Json> Function(String path, Json body);

/// What the server read from a receipt photo.
class ReceiptReading {
  const ReceiptReading({
    required this.suggestion,
    required this.rawText,
    this.items = const [],
  });

  factory ReceiptReading.fromJson(Json json) => ReceiptReading(
    suggestion: ReceiptSuggestion.fromJson(json),
    rawText: json['rawText'] as String? ?? '',
    items: (json['items'] as List<Object?>? ?? const [])
        .map((item) => ReceiptLine.fromJson(item! as Json))
        .toList(growable: false),
  );

  final ReceiptSuggestion suggestion;
  final String rawText;
  final List<ReceiptLine> items;
}

class ReceiptLine {
  const ReceiptLine({required this.name, this.quantity, this.amount});

  factory ReceiptLine.fromJson(Json json) => ReceiptLine(
    name: json['name']! as String,
    quantity: (json['quantity'] as num?)?.toDouble(),
    amount: json['amount'] as int?,
  );

  final String name;
  final double? quantity;
  final int? amount;
}

/// A voice note the server transcribed, with the transaction it suggests.
class VoiceReading {
  const VoiceReading({required this.transcript, required this.suggestion});

  factory VoiceReading.fromJson(Json json) => VoiceReading(
    transcript: json['transcript'] as String? ?? '',
    suggestion: ReceiptSuggestion.fromJson(json['suggestion']! as Json),
  );

  final String transcript;
  final ReceiptSuggestion suggestion;
}

const _readTimeout = Duration(seconds: 45);

String imageMime(Uint8List bytes) {
  if (bytes.length > 8 && bytes[0] == 0x89 && bytes[1] == 0x50) {
    return 'image/png';
  }
  if (bytes.length > 12 && bytes[8] == 0x57 && bytes[9] == 0x45) {
    return 'image/webp';
  }
  return 'image/jpeg';
}

/// Sends photos and recordings to the server for reading. Nothing is kept
/// on the device after the call.
class MediaRepository {
  const MediaRepository(this._post);

  factory MediaRepository.dio(Dio dio) => MediaRepository((path, body) async {
    try {
      final response = await dio.post<Object?>(
        path,
        data: body,
        options: Options(
          receiveTimeout: _readTimeout,
          sendTimeout: _readTimeout,
        ),
      );
      final data = response.data;
      return data is Map<String, Object?> ? data : const {};
    } on DioException catch (error) {
      throw toApiException(error);
    }
  });

  final MediaPost _post;

  Future<ReceiptReading> readReceipt(Uint8List image) async =>
      ReceiptReading.fromJson(
        await _post('/media/receipt', {
          'base64': base64Encode(image),
          'mime': imageMime(image),
        }),
      );

  Future<VoiceReading> transcribe(Uint8List wav) async => VoiceReading.fromJson(
    await _post('/media/voice', {
      'base64': base64Encode(wav),
      'mime': 'audio/wav',
    }),
  );
}

final mediaRepositoryProvider = Provider<MediaRepository>(
  (ref) => MediaRepository.dio(ref.watch(dioProvider)),
);
