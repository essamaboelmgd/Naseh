export const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const AUDIO_MIMES = [
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
  'audio/wav',
] as const;

export type ImageMime = (typeof IMAGE_MIMES)[number];
export type AudioMime = (typeof AUDIO_MIMES)[number];

export interface ReceiptItem {
  name: string;
  quantity: number | null;
  /** Line amount in piastres. */
  amount: number | null;
}

export interface ReceiptReading {
  merchant: string | null;
  /** Calendar date as YYYY-MM-DD. */
  date: string | null;
  /** Receipt total in piastres. */
  total: number | null;
  currency: string | null;
  items: ReceiptItem[];
  rawText: string;
  title: string | null;
  categoryKey: string | null;
  confidence: { total: number; date: number; merchant: number };
}

export interface VoiceSuggestion {
  type: 'EXPENSE' | 'INCOME' | null;
  /** Amount in piastres. */
  amount: number | null;
  currency: string | null;
  title: string | null;
  date: string | null;
  categoryKey: string | null;
  confidence: number;
}

export interface Transcription {
  text: string;
  language: string;
  suggestion: VoiceSuggestion;
}

export interface MediaReader {
  enabled: boolean;
  readReceipt(image: Buffer, mime: ImageMime): Promise<ReceiptReading>;
  transcribe(audio: Buffer, mime: AudioMime): Promise<Transcription>;
}
