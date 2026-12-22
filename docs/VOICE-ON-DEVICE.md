# On-device voice transcription: decision note

Status: investigation only (2026-12-22). Nothing here is implemented. Size and speed figures are estimates from the published model sizes and typical mid-range ARM phones; they must be measured in a spike before any commitment.

## Why

The owner does not want Google speech services. Today `LocalVoiceCapture.kt` uses `SpeechRecognizer.createOnDeviceSpeechRecognizer` (Android 12+, API 31). That is still the system recogniser, normally backed by the Google app and its downloaded Arabic pack, and it needs that pack installed. It does not fall back to cloud: on older Android, or when no on-device recogniser exists, it returns `unavailable`.

## Current behaviour (after this change)

- No silent cloud fallback exists in the code. `isOnDeviceRecognitionAvailable` false returns `unavailable`; any recogniser error also returns `unavailable`.
- The consent dialog now says recognition happens on the device only and the voice is not sent to any service. The earlier text said it "may use the internet", which was wrong for the on-device recogniser.
- On `unavailable` the voice screen shows that on-device voice recognition is not available, that the voice is not sent to any service, and asks the user to type the details. Typing stays available.

## Options

| Option | Model download | Arabic quality | Speed on a mid-range phone (estimate) | Notes |
|---|---|---|---|---|
| whisper.cpp tiny (multilingual), q5_1 | ~30 MB (75 MB fp16) | Poor, often unusable for Egyptian dialect | Faster than real time | Too inaccurate for amounts and merchants |
| whisper.cpp base, q5_1 | ~57 MB (142 MB fp16) | Weak; frequent wrong words and numbers | About 0.3 to 0.5x real time | Borderline; numbers are the risk |
| whisper.cpp small, q5_1 | ~180 MB (466 MB fp16) | Acceptable for Modern Standard Arabic, fair for Egyptian dialect | About 1 to 2x real time (a 10 s clip takes 10 to 20 s) | Smallest size that is plausible |
| whisper.cpp medium, q5_0 | ~500 MB | Good | Several x real time | Not realistic on mid-range |
| Vosk Arabic (mgb2 ~300 MB, small Tunisian ~150 MB) | 150 to 300+ MB | Modern Standard Arabic oriented; Egyptian dialect and numbers weak | Real time or faster, streaming | Easy streaming API, limited vocabulary, dialect mismatch |
| sherpa-onnx (Flutter package from the k2-fsa project) running Whisper small int8 | ~350 MB | Same as Whisper small | Comparable to whisper.cpp | Actively maintained Flutter plugin; bigger download |

APK impact: the native runtime (whisper.cpp or onnxruntime) adds roughly 3 to 15 MB per ABI. Models must not be bundled in the APK or AAB; download on first use over Wi-Fi, verify a pinned SHA-256, store in app files, and allow deleting from Settings.

Flutter integration: use a maintained FFI wrapper (a `whisper_flutter_new` style plugin around whisper.cpp, or `sherpa_onnx`) or a thin Kotlin/JNI module behind the existing `app.naseh/capture` channel. Plugin maintenance must be checked at spike time; owning a small JNI wrapper around whisper.cpp is the lowest-risk fallback. Audio capture keeps the existing RECORD_AUDIO permission, 16 kHz mono, clips capped at about 20 s.

## Recommendation

1. Do a one-day spike: whisper.cpp small q5_1 (and base q5_1 for comparison) on two real mid-range Android phones, with 20 recorded Egyptian-Arabic sentences of the kind users will say ("صرفت ٤٥ جنيه قهوة"). Measure word error on amounts and categories, latency and peak memory.
2. If the spike passes, ship whisper small q5_1 as an optional "download the voice model (about 180 MB)" step, used when the system on-device recogniser is unavailable or the user prefers it. Typing stays the always-available path.
3. Do not ship tiny or base for Arabic. Do not use Vosk as the main engine because of dialect and number accuracy.
4. Keep the downstream flow unchanged: the transcript goes to a local text editor, then (like receipts) to a server parse endpoint for suggested amount and merchant, and the user confirms before anything is saved. Money parsing stays on the server.
5. Never send audio off the device. No cloud engine is a fallback; the unavailable state is final and offers typing.
