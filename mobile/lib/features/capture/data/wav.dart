import 'dart:typed_data';

/// Wraps raw 16-bit mono PCM in a canonical WAV header.
Uint8List pcm16ToWav(Uint8List pcm, {int sampleRate = 16000}) {
  const channels = 1;
  const bytesPerSample = 2;
  final byteRate = sampleRate * channels * bytesPerSample;
  final header = ByteData(44)
    ..setUint32(0, 0x52494646)
    ..setUint32(4, 36 + pcm.length, Endian.little)
    ..setUint32(8, 0x57415645)
    ..setUint32(12, 0x666d7420)
    ..setUint32(16, 16, Endian.little)
    ..setUint16(20, 1, Endian.little)
    ..setUint16(22, channels, Endian.little)
    ..setUint32(24, sampleRate, Endian.little)
    ..setUint32(28, byteRate, Endian.little)
    ..setUint16(32, channels * bytesPerSample, Endian.little)
    ..setUint16(34, bytesPerSample * 8, Endian.little)
    ..setUint32(36, 0x64617461)
    ..setUint32(40, pcm.length, Endian.little);
  return Uint8List(44 + pcm.length)
    ..setRange(0, 44, header.buffer.asUint8List())
    ..setRange(44, 44 + pcm.length, pcm);
}
