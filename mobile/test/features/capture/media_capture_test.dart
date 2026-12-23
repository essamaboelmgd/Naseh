import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/capture/data/media_devices.dart';
import 'package:naseh/features/capture/data/media_repository.dart';
import 'package:naseh/features/capture/data/wav.dart';
import 'package:naseh/features/capture/presentation/voice_recorder_sheet.dart';

import '../../helpers.dart';

class _Recorder implements PcmRecorder {
  _Recorder({
    this.permitted = true,
    this.fails = false,
    this.stopFails = false,
  });
  final bool permitted;
  final bool fails;
  final bool stopFails;
  bool stopped = false;
  bool disposed = false;

  @override
  Future<bool> ensurePermission() async => permitted;

  @override
  Future<Stream<Uint8List>> start() async {
    if (fails) throw StateError('no microphone');
    return Stream.value(Uint8List(32000));
  }

  @override
  Future<void> stop() async {
    stopped = true;
    if (stopFails) throw StateError('stop failed');
  }

  @override
  Future<void> dispose() async => disposed = true;
}

const _voiceJson = {
  'transcript': 'دفعت خمسين جنيه',
  'language': 'ar',
  'suggestion': {
    'type': 'EXPENSE',
    'total': {'amount': 5000, 'confidence': 0.9},
    'date': null,
    'merchant': {'name': 'مواصلات', 'confidence': 0.9},
    'currency': {'code': 'EGP', 'confidence': 0.5},
    'categoryKey': 'transport',
  },
};

Future<VoiceOutcome?> _run(
  WidgetTester tester, {
  required _Recorder recorder,
  required MediaPost post,
  Future<void> Function()? during,
}) async {
  usePhoneScreen(tester);
  VoiceOutcome? outcome;
  var finished = false;
  await tester.pumpWidget(
    testApp(
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () async {
              outcome = await recordVoice(context);
              finished = true;
            },
            child: const Text('open'),
          ),
        ),
      ),
      overrides: [
        pcmRecorderFactoryProvider.overrideWithValue(() => recorder),
        mediaRepositoryProvider.overrideWithValue(MediaRepository(post)),
      ],
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
  if (during != null) await during();
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  expect(find.byType(VoiceRecorderSheet), findsNothing);
  expect(finished || during == null, isTrue);
  return outcome;
}

void main() {
  test('pcm16ToWav writes a canonical header', () {
    final wav = pcm16ToWav(Uint8List(32000));
    expect(wav.length, 32044);
    expect(String.fromCharCodes(wav.sublist(0, 4)), 'RIFF');
    expect(String.fromCharCodes(wav.sublist(8, 12)), 'WAVE');
    expect(ByteData.sublistView(wav).getUint32(28, Endian.little), 32000);
  });

  test(
    'repository sends base64 with the sniffed mime and parses readings',
    () async {
      final bodies = <String, Map<String, Object?>>{};
      final repo = MediaRepository((path, body) async {
        bodies[path] = body;
        return path == '/media/voice'
            ? _voiceJson
            : {
                'total': {'amount': 12550, 'confidence': 0.9},
                'date': {'date': '2026-12-10', 'confidence': 0.8},
                'merchant': {'name': 'كارفور', 'confidence': 0.7},
                'currency': {'code': 'EGP', 'confidence': 0.9},
                'items': [
                  {'name': 'لبن', 'quantity': 2, 'amount': 6000},
                ],
                'rawText': 'كارفور',
              };
      });
      final receipt = await repo.readReceipt(
        Uint8List.fromList([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0]),
      );
      expect(bodies['/media/receipt']!['mime'], 'image/png');
      expect(receipt.suggestion.total!.value, 12550);
      expect(receipt.items.single.name, 'لبن');
      final voice = await repo.transcribe(pcm16ToWav(Uint8List(100)));
      expect(bodies['/media/voice']!['mime'], 'audio/wav');
      expect(voice.transcript, 'دفعت خمسين جنيه');
      expect(voice.suggestion.income, isFalse);
      expect(voice.suggestion.merchant!.value, 'مواصلات');
    },
  );

  testWidgets('recorder shows a running timer, then returns the reading', (
    tester,
  ) async {
    final recorder = _Recorder();
    final outcome = await _run(
      tester,
      recorder: recorder,
      post: (_, _) async => _voiceJson,
      during: () async {
        await tester.pump(const Duration(seconds: 3));
        expect(find.text('00:03'), findsOneWidget);
        expect(find.text('وقّف وابعت'), findsOneWidget);
        await tester.tap(find.text('وقّف وابعت'));
        await tester.pump();
      },
    );
    expect(outcome!.kind, VoiceOutcomeKind.reading);
    expect(outcome.reading!.transcript, 'دفعت خمسين جنيه');
    expect(recorder.stopped, isTrue);
  });

  testWidgets('recorder stops by itself at the 60 second limit', (
    tester,
  ) async {
    final outcome = await _run(
      tester,
      recorder: _Recorder(),
      post: (_, _) async => _voiceJson,
      during: () async {
        await tester.pump(const Duration(seconds: voiceMaxSeconds));
      },
    );
    expect(outcome!.kind, VoiceOutcomeKind.reading);
  });

  testWidgets('a server outage offers manual entry', (tester) async {
    final outcome = await _run(
      tester,
      recorder: _Recorder(),
      post: (_, _) async => throw const ApiException(503, 'MEDIA_UNAVAILABLE'),
      during: () async {
        await tester.pump(const Duration(seconds: 2));
        await tester.tap(find.text('وقّف وابعت'));
        await tester.pump();
      },
    );
    expect(outcome!.kind, VoiceOutcomeKind.failed);
    expect(outcome.message, contains('سجّل بإيدك'));
  });

  testWidgets('a recorder stop failure closes the sheet and releases it', (
    tester,
  ) async {
    final recorder = _Recorder(stopFails: true);
    final outcome = await _run(
      tester,
      recorder: recorder,
      post: (_, _) async => _voiceJson,
      during: () async {
        await tester.tap(find.text('وقّف وابعت'));
        await tester.pump();
      },
    );
    expect(outcome!.kind, VoiceOutcomeKind.failed);
    expect(recorder.disposed, isTrue);
  });

  testWidgets('a plan limit is reported, not hidden by a fallback', (
    tester,
  ) async {
    final outcome = await _run(
      tester,
      recorder: _Recorder(),
      post: (_, _) async => throw const ApiException(402, 'PLAN_LIMIT_REACHED'),
      during: () async {
        await tester.pump(const Duration(seconds: 2));
        await tester.tap(find.text('وقّف وابعت'));
        await tester.pump();
      },
    );
    expect(outcome!.kind, VoiceOutcomeKind.failed);
    expect(outcome.message, contains('بريميوم'));
  });

  testWidgets(
    'denied microphone permission and a broken recorder are distinct',
    (tester) async {
      final denied = await _run(
        tester,
        recorder: _Recorder(permitted: false),
        post: (_, _) async => _voiceJson,
      );
      expect(denied!.kind, VoiceOutcomeKind.denied);
      final broken = await _run(
        tester,
        recorder: _Recorder(fails: true),
        post: (_, _) async => _voiceJson,
      );
      expect(broken!.kind, VoiceOutcomeKind.failed);
    },
  );
}
