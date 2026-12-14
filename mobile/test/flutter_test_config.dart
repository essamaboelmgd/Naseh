import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

/// Loads the real fonts so golden images show Arabic text instead of boxes.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('ar_EG');
  await _loadFont('Readex Pro', [
    'assets/fonts/ReadexPro-Regular.ttf',
    'assets/fonts/ReadexPro-Medium.ttf',
    'assets/fonts/ReadexPro-SemiBold.ttf',
    'assets/fonts/ReadexPro-Bold.ttf',
  ]);
  await _loadFont('Rubik', ['assets/fonts/Rubik-Bold.ttf']);
  await _loadFont('MaterialIcons', ['fonts/MaterialIcons-Regular.otf']);
  await testMain();
}

Future<void> _loadFont(String family, List<String> assets) async {
  final loader = FontLoader(family);
  for (final asset in assets) {
    loader.addFont(rootBundle.load(asset));
  }
  try {
    await loader.load();
  } on FlutterError {
    // An icon font missing from the test bundle only changes how icons look.
  }
}
