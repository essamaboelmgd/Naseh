import type { StatementExtractInput } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';

export const MAX_STATEMENT_BYTES = 4 * 1024 * 1024;
const ENCODING_CHUNK_BYTES = 0x8000;

export function statementFormat(
  file: Pick<File, 'name' | 'size'>,
): StatementExtractInput['format'] {
  if (file.size < 1 || file.size > MAX_STATEMENT_BYTES)
    throw new Error(
      say(
        'حجم PDF أو XLSX لازم يكون 4 ميجابايت أو أقل.',
        'The PDF or XLSX file must be 4 MB or smaller.',
      ),
    );
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (extension !== 'pdf' && extension !== 'xlsx')
    throw new Error(say('اختار ملف PDF أو XLSX.', 'Choose a PDF or XLSX file.'));
  return extension === 'pdf' ? 'PDF' : 'XLSX';
}

export async function encodeStatement(file: File): Promise<StatementExtractInput> {
  const format = statementFormat(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += ENCODING_CHUNK_BYTES) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + ENCODING_CHUNK_BYTES)));
  }
  return { format, base64: btoa(chunks.join('')) };
}
