import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

enum TransactionExportFormat { csv, xlsx }

class TransactionExport {
  const TransactionExport({
    required this.fileName,
    required this.mimeType,
    required this.bytes,
  });

  final String fileName;
  final String mimeType;
  final Uint8List bytes;

  factory TransactionExport.fromJson(Json json) => TransactionExport(
    fileName: json['fileName']! as String,
    mimeType: json['mimeType']! as String,
    bytes: base64Decode(json['contentBase64']! as String),
  );
}

class SettingsExportRepository {
  SettingsExportRepository(this._api);

  final ApiClient _api;

  Future<TransactionExport> transactions(
    TransactionExportFormat format,
  ) async => TransactionExport.fromJson(
    await _api.get('/exports/transactions', query: {'format': format.name}),
  );
}

/// Opens the platform's save dialog. Bytes are never written to app storage on Dart.
class ExportFileSaver {
  const ExportFileSaver();

  Future<bool> save(TransactionExport file) async {
    const channel = MethodChannel('app.naseh/settings');
    return await channel.invokeMethod<bool>('saveExport', {
          'fileName': file.fileName,
          'mimeType': file.mimeType,
          'bytes': file.bytes,
        }) ??
        false;
  }
}

final settingsExportRepositoryProvider = Provider<SettingsExportRepository>(
  (ref) => SettingsExportRepository(ref.watch(apiClientProvider)),
);

final exportFileSaverProvider = Provider<ExportFileSaver>(
  (ref) => const ExportFileSaver(),
);
