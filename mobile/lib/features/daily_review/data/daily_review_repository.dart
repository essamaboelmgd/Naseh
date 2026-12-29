import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

class ReviewDay {
  const ReviewDay({required this.date, required this.reviewed, bool? active})
    : active = active ?? reviewed;

  factory ReviewDay.fromJson(Json json) => ReviewDay(
    date: DateTime.parse(json['date']! as String),
    reviewed: json['reviewed']! as bool,
    active: json['active'] as bool?,
  );

  final DateTime date;
  final bool reviewed;

  /// The day counts towards the streak: reviewed, or something was recorded.
  final bool active;
}

class ReviewTransaction {
  const ReviewTransaction({
    required this.id,
    required this.title,
    required this.type,
    required this.amount,
    required this.currency,
    this.accountName,
    this.toAccountName,
    this.categoryName,
    this.categoryIcon,
    this.categoryTone,
  });

  factory ReviewTransaction.fromJson(Json json) => ReviewTransaction(
    id: json['id']! as String,
    title: json['title'] as String?,
    type: json['type']! as String,
    amount: (json['amount']! as num).toInt(),
    currency: json['currency']! as String,
    accountName: json['accountName'] as String?,
    toAccountName: json['toAccountName'] as String?,
    categoryName: json['categoryName'] as String?,
    categoryIcon: json['categoryIcon'] as String?,
    categoryTone: json['categoryTone'] as String?,
  );

  final String id;
  final String? title;
  final String type;
  final int amount;
  final String currency;
  final String? accountName;
  final String? toAccountName;
  final String? categoryName;
  final String? categoryIcon;
  final String? categoryTone;
}

class DailyReview {
  const DailyReview({
    required this.date,
    required this.streak,
    required this.days,
    required this.transactions,
    required this.reviewed,
  });

  factory DailyReview.fromJson(Json json) => DailyReview(
    date: DateTime.parse(json['date']! as String),
    streak: (json['streak']! as num).toInt(),
    days: (json['days']! as List<Object?>)
        .map((day) => ReviewDay.fromJson(day! as Json))
        .toList(growable: false),
    transactions: (json['transactions']! as List<Object?>)
        .map((item) => ReviewTransaction.fromJson(item! as Json))
        .toList(growable: false),
    reviewed: json['reviewed']! as bool,
  );

  final DateTime date;
  final int streak;
  final List<ReviewDay> days;
  final List<ReviewTransaction> transactions;
  final bool reviewed;
}

class DailyReviewRepository {
  DailyReviewRepository(this._api);
  final ApiClient _api;

  Future<DailyReview> load() async =>
      DailyReview.fromJson(await _api.get('/daily-review'));

  Future<DailyReview> complete() async =>
      DailyReview.fromJson(await _api.post('/daily-review/complete'));
}

final dailyReviewRepositoryProvider = Provider<DailyReviewRepository>(
  (ref) => DailyReviewRepository(ref.watch(apiClientProvider)),
);
