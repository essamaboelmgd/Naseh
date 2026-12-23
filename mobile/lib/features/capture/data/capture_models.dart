import '../../../core/network/api_client.dart' show Json;

enum CaptureSource {
  sms('SMS'),
  statement('STATEMENT'),
  receipt('RECEIPT'),
  voice('VOICE');

  const CaptureSource(this.api);
  final String api;
}

enum CaptureStatus {
  pending('PENDING'),
  confirmed('CONFIRMED'),
  dismissed('DISMISSED');

  const CaptureStatus(this.api);
  final String api;
}

enum SmsPreviewReason { unrecognized, ambiguous }

class StatementExtraction {
  const StatementExtraction({this.rows, this.text});

  factory StatementExtraction.fromJson(Json json) => StatementExtraction(
    rows: (json['rows'] as List<Object?>?)
        ?.map((row) => (row! as List<Object?>).cast<String>())
        .toList(),
    text: json['text'] as String?,
  );

  final List<List<String>>? rows;
  final String? text;
}

/// A server suggestion. It remains local until the user stages it.
class SmsPreviewCandidate {
  const SmsPreviewCandidate({
    required this.externalId,
    required this.sender,
    required this.amount,
    required this.income,
    required this.currency,
    required this.occurredAt,
    this.title,
  });

  factory SmsPreviewCandidate.fromJson(Json json) => SmsPreviewCandidate(
    externalId: json['externalId']! as String,
    sender: json['sender']! as String,
    amount: json['amount']! as int,
    income: json['type'] == 'INCOME',
    currency: json['currency']! as String,
    occurredAt: DateTime.parse(json['occurredAt']! as String).toLocal(),
    title: json['title'] as String?,
  );

  final String externalId;
  final String sender;
  final int amount;
  final bool income;
  final String currency;
  final DateTime occurredAt;
  final String? title;
}

/// One value the server read from receipt text, with how sure it is (0 to 1).
class Suggested<T> {
  const Suggested(this.value, this.confidence);

  final T value;
  final double confidence;

  bool get uncertain => confidence < 0.5;
}

/// Server suggestions for a receipt. The user edits and confirms them.
class ReceiptSuggestion {
  const ReceiptSuggestion({
    this.total,
    this.date,
    this.merchant,
    this.currency,
    this.income,
  });

  factory ReceiptSuggestion.fromJson(Json json) {
    Suggested<T>? read<T>(String key, T Function(Json) pick) {
      final item = json[key] as Json?;
      if (item == null) return null;
      return Suggested(pick(item), (item['confidence']! as num).toDouble());
    }

    return ReceiptSuggestion(
      total: read('total', (j) => j['amount']! as int),
      date: read(
        'date',
        (j) => DateTime.parse('${j['date']! as String}T12:00:00'),
      ),
      merchant: read('merchant', (j) => j['name']! as String),
      currency: read('currency', (j) => j['code']! as String),
      income: switch (json['type']) {
        'INCOME' => true,
        'EXPENSE' => false,
        _ => null,
      },
    );
  }

  final Suggested<int>? total;
  final Suggested<DateTime>? date;
  final Suggested<String>? merchant;
  final Suggested<String>? currency;

  /// Set by voice readings, which also tell income from spending.
  final bool? income;
}

class SmsPreview {
  const SmsPreview({this.candidate, this.reason});

  factory SmsPreview.fromJson(Json json) => SmsPreview(
    candidate: json['candidate'] == null
        ? null
        : SmsPreviewCandidate.fromJson(json['candidate']! as Json),
    reason: switch (json['reason']) {
      'UNRECOGNIZED' => SmsPreviewReason.unrecognized,
      'AMBIGUOUS' => SmsPreviewReason.ambiguous,
      _ => null,
    },
  );

  final SmsPreviewCandidate? candidate;
  final SmsPreviewReason? reason;
}

class CaptureDraft {
  const CaptureDraft({
    required this.id,
    required this.source,
    required this.status,
    required this.title,
    required this.amount,
    required this.currency,
    required this.income,
    required this.occurredAt,
    this.sender,
    this.accountId,
    this.transactionId,
  });

  factory CaptureDraft.fromJson(Json json) => CaptureDraft(
    id: json['id']! as String,
    source: CaptureSource.values.firstWhere((s) => s.api == json['source']),
    status: CaptureStatus.values.firstWhere((s) => s.api == json['status']),
    title: json['title'] as String? ?? '',
    amount: json['amount']! as int,
    currency: json['currency']! as String,
    income: json['type'] == 'INCOME',
    occurredAt: DateTime.parse(json['occurredAt']! as String).toLocal(),
    sender: json['sender'] as String?,
    accountId: json['accountId'] as String?,
    transactionId: json['transactionId'] as String?,
  );

  final String id;
  final CaptureSource source;
  final CaptureStatus status;
  final String title;
  final int amount;
  final String currency;
  final bool income;
  final DateTime occurredAt;
  final String? sender;
  final String? accountId;
  final String? transactionId;
}

class CaptureSummary {
  const CaptureSummary({
    this.duplicates = 0,
    this.imported,
    this.pending = const [],
    this.recorded = const [],
  });

  final int duplicates;
  final int? imported;
  final List<CaptureDraft> pending;
  final List<CaptureDraft> recorded;

  int get fresh => imported ?? pending.length;
  int get read => fresh + duplicates;
}

class CaptureEdit {
  const CaptureEdit({
    required this.title,
    required this.amount,
    required this.income,
    required this.categoryId,
    required this.accountId,
    required this.occurredAt,
  });

  final String title;
  final int amount;
  final bool income;
  final String? categoryId;
  final String accountId;
  final DateTime occurredAt;

  Json toConfirmJson() => {
    'type': income ? 'INCOME' : 'EXPENSE',
    'amount': amount,
    'accountId': accountId,
    'categoryId': categoryId,
    'title': title.trim().isEmpty ? null : title.trim(),
    'occurredAt': occurredAt.toUtc().toIso8601String(),
  };
}
