import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'capture_models.dart';

class CaptureRepository {
  const CaptureRepository(this._api);
  final ApiClient _api;

  Future<({List<CaptureDraft> items, int duplicates})> _result(
    Json json,
  ) async => (
    items: _drafts(json['items']),
    duplicates: json['duplicateCount']! as int,
  );

  List<CaptureDraft> _drafts(Object? value) => (value! as List<Object?>)
      .map((item) => CaptureDraft.fromJson(item! as Json))
      .toList(growable: false);

  Future<List<CaptureDraft>> list(
    CaptureStatus status,
    CaptureSource source,
  ) async {
    final items = <CaptureDraft>[];
    var page = 1;
    while (true) {
      final result = await _api.get(
        '/capture',
        query: {
          'status': status.api,
          'source': source.api,
          'page': page,
          'pageSize': 100,
        },
      );
      final batch = _drafts(result['items']);
      items.addAll(batch);
      if (items.length >= (result['total']! as int) || batch.isEmpty) {
        return items;
      }
      page++;
    }
  }

  Future<({List<CaptureDraft> items, int duplicates})> stage(Json item) async =>
      _result(
        await _api.post('/capture/import', {
          'items': [item],
        }),
      );

  Future<({List<CaptureDraft> items, int duplicates})> statement(
    Json body,
  ) async => _result(await _api.post('/capture/statement', body));

  Future<StatementExtraction> extractStatement({
    required String format,
    required String base64,
  }) async => StatementExtraction.fromJson(
    await _api.post('/capture/statement/extract', {
      'format': format,
      'base64': base64,
    }),
  );

  Future<SmsPreview> previewSms({
    required String sender,
    required String text,
    required DateTime receivedAt,
  }) async => SmsPreview.fromJson(
    await _api.post('/capture/sms/preview', {
      'sender': sender,
      'text': text,
      'receivedAt': receivedAt.toUtc().toIso8601String(),
    }),
  );

  Future<ReceiptSuggestion> previewReceipt(String text) async =>
      ReceiptSuggestion.fromJson(
        await _api.post('/capture/receipt/preview', {'text': text}),
      );

  Future<CaptureDraft> confirm(String id, CaptureEdit edit) async =>
      CaptureDraft.fromJson(
        await _api.post('/capture/$id/confirm', edit.toConfirmJson()),
      );

  Future<void> dismiss(String id) async {
    await _api.post('/capture/$id/dismiss');
  }
}

final captureRepositoryProvider = Provider<CaptureRepository>(
  (ref) => CaptureRepository(ref.watch(apiClientProvider)),
);

final captureCandidatesProvider = FutureProvider.autoDispose
    .family<List<CaptureDraft>, CaptureSource>((ref, source) async {
      final repo = ref.watch(captureRepositoryProvider);
      final results = await Future.wait([
        repo.list(CaptureStatus.pending, source),
        repo.list(CaptureStatus.confirmed, source),
      ]);
      return [...results[0], ...results[1]];
    }, retry: (_, _) => null);
