import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../storage/secure_store.dart';
import 'tour_step.dart';

const _seenKey = 'naseh.appTourSeen';

/// Whether this device already finished or skipped the app tour. Unknown
/// (loading or unreadable storage) counts as seen, so the tour never flashes.
final appTourSeenProvider = FutureProvider<bool>((ref) async {
  try {
    return await ref.read(secureStoreProvider).read(_seenKey) != null;
  } on Object {
    return true;
  }
});

/// The home shell widgets the app tour points at.
abstract final class AppTourAnchors {
  static final hero = GlobalKey(debugLabel: 'tour-hero');
  static final accounts = GlobalKey(debugLabel: 'tour-accounts');
  static final record = GlobalKey(debugLabel: 'tour-record');
  static final plan = GlobalKey(debugLabel: 'tour-plan');
  static final assistant = GlobalKey(debugLabel: 'tour-assistant');

  static List<TourStep> get steps => [
    TourStep(
      anchor: hero,
      title: 'ملخص فلوسك',
      body: 'هنا بتشوف دخلك ومصروفك الشهر ده وإيه اللي فاضل معاك.',
    ),
    TourStep(
      anchor: accounts,
      title: 'حساباتك',
      body: 'البنك والمحفظة والكاش في مكان واحد. اضغط على أي حساب تشوف حركته.',
    ),
    TourStep(
      anchor: record,
      title: 'سجّل أي عملية',
      body: 'اضغط هنا وسجّل مصروف أو دخل في ثواني، بالكتابة أو بصوتك.',
    ),
    TourStep(
      anchor: plan,
      title: 'خطتك المالية',
      body: 'ناصح بيقسم دخلك الشهر ده ويقولك كل جزء رايح فين.',
    ),
    TourStep(
      anchor: assistant,
      title: 'اسأل ناصح',
      body: 'اسأله عن فلوسك بأي كلام عادي، وهيرد عليك من بياناتك.',
    ),
  ];
}

/// Where the tour stands: its steps and the one being shown.
@immutable
class AppTourState {
  const AppTourState({required this.steps, this.index = 0});

  final List<TourStep> steps;
  final int index;

  TourStep get current => steps[index];
  bool get isLast => index == steps.length - 1;
}

/// Drives the tour. State is null while no tour is showing.
class AppTourController extends Notifier<AppTourState?> {
  @override
  AppTourState? build() => null;

  void start() => state = AppTourState(steps: AppTourAnchors.steps);

  Future<void> next() async {
    final current = state;
    if (current == null) return;
    if (current.isLast) return finish();
    state = AppTourState(steps: current.steps, index: current.index + 1);
  }

  /// Ends the tour, whether finished or skipped, and remembers it.
  Future<void> finish() async {
    state = null;
    try {
      await ref.read(secureStoreProvider).write(_seenKey, '1');
    } on Object {
      return;
    } finally {
      ref.invalidate(appTourSeenProvider);
    }
  }
}

final appTourProvider = NotifierProvider<AppTourController, AppTourState?>(
  AppTourController.new,
);
