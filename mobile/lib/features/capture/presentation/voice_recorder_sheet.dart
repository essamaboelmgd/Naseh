import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/media_devices.dart';
import '../data/media_repository.dart';
import '../data/wav.dart';
import '../../../core/localization/app_language.dart';

const voiceMaxSeconds = 60;

enum VoiceOutcomeKind { reading, denied, failed }

class VoiceOutcome {
  const VoiceOutcome.reading(VoiceReading this.reading)
    : kind = VoiceOutcomeKind.reading,
      message = null;
  const VoiceOutcome.denied()
    : kind = VoiceOutcomeKind.denied,
      reading = null,
      message = null;
  const VoiceOutcome.failed(String this.message)
    : kind = VoiceOutcomeKind.failed,
      reading = null;

  final VoiceOutcomeKind kind;
  final VoiceReading? reading;
  final String? message;
}

enum _Phase { starting, recording, uploading }

String formatElapsed(int seconds) =>
    '${(seconds ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}';

/// Records up to a minute in memory, then sends it to the server to read.
class VoiceRecorderSheet extends ConsumerStatefulWidget {
  const VoiceRecorderSheet({super.key});

  @override
  ConsumerState<VoiceRecorderSheet> createState() => _VoiceRecorderSheetState();
}

class _VoiceRecorderSheetState extends ConsumerState<VoiceRecorderSheet> {
  late final PcmRecorder _recorder = ref.read(pcmRecorderFactoryProvider)();
  final _chunks = BytesBuilder(copy: false);
  StreamSubscription<Uint8List>? _subscription;
  Timer? _ticker;
  _Phase _phase = _Phase.starting;
  bool _stopRequested = false;
  int _seconds = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_begin());
  }

  Future<void> _begin() async {
    try {
      if (!await _recorder.ensurePermission()) {
        return _finish(const VoiceOutcome.denied());
      }
      final stream = await _recorder.start();
      _subscription = stream.listen(_chunks.add);
      _ticker = Timer.periodic(const Duration(seconds: 1), _tick);
      if (mounted) setState(() => _phase = _Phase.recording);
      if (mounted && _stopRequested) unawaited(_stopAndSend());
    } on Object {
      _finish(
        const VoiceOutcome.failed(
          'خدمة قراءة الصوت مش متاحة دلوقتي، جرّب بعد شوية أو سجّل بإيدك',
        ),
      );
    }
  }

  void _tick(Timer timer) {
    if (!mounted) return;
    setState(() => _seconds++);
    if (_seconds >= voiceMaxSeconds) unawaited(_stopAndSend());
  }

  Future<void> _halt() async {
    _ticker?.cancel();
    await _recorder.stop();
    unawaited(_subscription?.cancel());
  }

  Future<void> _stopAndSend() async {
    if (_phase == _Phase.starting) {
      _stopRequested = true;
      return;
    }
    if (_phase != _Phase.recording) return;
    setState(() => _phase = _Phase.uploading);
    try {
      await _halt();
      final pcm = _chunks.takeBytes();
      if (pcm.length < 16000) {
        return _finish(
          const VoiceOutcome.failed('التسجيل قصير أوي. جرّب تاني.'),
        );
      }
      final reading = await ref
          .read(mediaRepositoryProvider)
          .transcribe(pcm16ToWav(pcm));
      _finish(VoiceOutcome.reading(reading));
    } on Object catch (error) {
      _ticker?.cancel();
      unawaited(_subscription?.cancel().catchError((Object _) {}));
      _subscription = null;
      try {
        await _recorder.dispose();
      } on Object {
        // The sheet still needs to finish if release fails.
      }
      if (!mounted) return;
      _finish(
        VoiceOutcome.failed(
          error is ApiException && error.code == 'PLAN_LIMIT_REACHED'
              ? tr(
                  'قراءة الصوت متاحة مع بريميوم. تقدر تسجّل بإيدك.',
                  'Voice reading is available with Premium. You can enter it manually.',
                )
              : tr(
                  'خدمة قراءة الصوت مش متاحة دلوقتي، جرّب بعد شوية أو سجّل بإيدك',
                  'Voice reading is unavailable right now. Try later or enter it manually.',
                ),
        ),
      );
    }
  }

  Future<void> _cancel() async {
    try {
      await _halt();
    } on Object {
      try {
        await _recorder.dispose();
      } on Object {
        // Closing the sheet takes priority over release errors.
      }
    } finally {
      if (mounted) Navigator.of(context).pop();
    }
  }

  void _finish(VoiceOutcome outcome) {
    if (mounted) ModalRoute.of(context)?.navigator?.pop(outcome);
  }

  @override
  void dispose() {
    _ticker?.cancel();
    unawaited(_subscription?.cancel());
    unawaited(_recorder.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final recording = _phase == _Phase.recording;
    final uploading = _phase == _Phase.uploading;
    return PopScope(
      canPop: false,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 14,
            children: [
              NasehText(
                uploading
                    ? tr('بنسمع التسجيل…', 'Listening to your recording…')
                    : recording
                    ? tr(
                        'بنسمعك… قول العملية',
                        'Listening… say the transaction',
                      )
                    : tr('بنجهّز الميكروفون…', 'Getting the microphone ready…'),
                style: NasehType.h3,
              ),
              Semantics(
                liveRegion: true,
                label: tr(
                  'مدة التسجيل ${formatElapsed(_seconds)}',
                  'Recording time ${formatElapsed(_seconds)}',
                ),
                child: Text(
                  formatElapsed(_seconds),
                  textDirection: TextDirection.ltr,
                  style: NasehType.h1.copyWith(color: palette.ink),
                ),
              ),
              NasehText('بتقف لوحدها بعد 60 ثانية', style: NasehType.caption),
              if (uploading)
                const CircularProgressIndicator()
              else
                NasehButton(
                  label: 'وقّف وابعت',
                  icon: Lucide.check,
                  onPressed: _stopAndSend,
                ),
              TextButton(
                onPressed: uploading ? null : _cancel,
                child: const NasehText('إلغاء'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Shows the recorder and returns what happened, or null when cancelled.
Future<VoiceOutcome?> recordVoice(BuildContext context) =>
    showModalBottomSheet<VoiceOutcome>(
      context: context,
      isDismissible: false,
      enableDrag: false,
      backgroundColor: NasehPalette.of(context).surface,
      builder: (_) => const VoiceRecorderSheet(),
    );
