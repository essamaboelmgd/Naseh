import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'daily_review_repository.dart';

final dailyReviewProvider = FutureProvider.autoDispose<DailyReview>(
  (ref) => ref.watch(dailyReviewRepositoryProvider).load(),
);
