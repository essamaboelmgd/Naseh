import readXlsxFile from 'read-excel-file/node';
import { fromBufferPromise } from 'yauzl';
import { zipSync } from 'fflate';
import { SaxesParser } from 'saxes';

const MAX_TEXT = 60_000;
const MAX_ROWS = 101;
const MAX_COLUMNS = 50;
const MAX_EXPANDED = 4 * 1024 * 1024;

class Unsupported extends Error {}

function reject(message: string): never {
  throw new Unsupported(message);
}

function checkXml(bytes: Uint8Array) {
  const parser = new SaxesParser({ xmlns: true });
  let rows = 0;
  let cells = 0;
  parser.on('doctype', () => reject('XML document types are unsupported'));
  parser.on('opentag', (tag) => {
    const ref = tag.attributes.r;
    const value = ref?.value;
    if (tag.local === 'row') {
      rows++;
      if (rows > MAX_ROWS || (value && Number(value) > MAX_ROWS))
        reject('At most 101 spreadsheet rows including the header');
    }
    if (tag.local === 'c') {
      cells++;
      const match = /^([A-Z]+)([1-9][0-9]*)$/.exec(value ?? '');
      if (!match || cells > MAX_ROWS * MAX_COLUMNS)
        reject('Invalid or oversized spreadsheet cell range');
      let column = 0;
      for (const char of match[1] ?? '') column = column * 26 + char.charCodeAt(0) - 64;
      if (column > MAX_COLUMNS || Number(match[2]) > MAX_ROWS)
        reject('At most 101 rows and 50 spreadsheet columns');
    }
  });
  parser.write(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).close();
}

async function spreadsheet(bytes: Buffer) {
  if (bytes.length < 4 || bytes.readUInt32LE(0) !== 0x04034b50) reject('Expected an XLSX workbook');
  const zip = await fromBufferPromise(bytes, {
    lazyEntries: true,
    validateEntrySizes: true,
    strictFileNames: true,
  });
  const files = Object.create(null) as Record<string, Uint8Array>;
  let expanded = 0;
  try {
    if (zip.entryCount > 128) reject('Too many ZIP entries');
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName.endsWith('/')) continue;
      if (Object.hasOwn(files, entry.fileName) || entry.isEncrypted())
        reject('Duplicate or encrypted ZIP entry');
      if (entry.uncompressedSize > MAX_EXPANDED - expanded)
        reject('Workbook exceeds expanded size limit');
      const stream = await zip.openReadStreamPromise(entry);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        const part = Buffer.from(chunk as Uint8Array);
        expanded += part.length;
        if (expanded > MAX_EXPANDED) {
          stream.destroy();
          reject('Workbook exceeds expanded size limit');
        }
        chunks.push(part);
      }
      const data = Buffer.concat(chunks);
      if (!/\.(xml|rels)$/i.test(entry.fileName))
        reject('Workbook contains unsupported binary entries');
      checkXml(data);
      files[entry.fileName] = data;
    }
  } finally {
    zip.close();
  }
  if (!files['xl/workbook.xml'] || !files['[Content_Types].xml'])
    reject('Expected an XLSX workbook');
  // Repack validated entries so the workbook parser never sees untrusted ZIP metadata.
  const sheets = await readXlsxFile(Buffer.from(zipSync(files, { level: 0 })), {
    worker: false,
    trim: false,
    parseNumber: (value) => value,
  });
  if (sheets.length !== 1) reject('Use an XLSX workbook with exactly one sheet');
  const data = sheets[0]?.data ?? [];
  if (!data.length || data.length > MAX_ROWS) reject('Empty or oversized workbook');
  let length = 0;
  const rows = data.map((row) => {
    if (row.length > MAX_COLUMNS) reject('At most 50 spreadsheet columns');
    return row.map((cell) => {
      const value = cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? '');
      length += value.length;
      if (length > MAX_TEXT) reject('Extracted content exceeds 60,000 characters');
      return value;
    });
  });
  if (!rows.some((row) => row.some((value) => value.trim())))
    reject('Workbook has no usable cells');
  return { rows };
}

async function pdf(bytes: Buffer) {
  if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) reject('Expected a PDF file');
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    useWasm: false,
    stopAtErrors: true,
    disableFontFace: true,
  });
  try {
    const document = await task.promise;
    if (document.numPages < 1 || document.numPages > 20) reject('PDF must contain 1 to 20 pages');
    let text = '';
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      let pageText = '';
      for (const item of content.items) {
        if ('str' in item) pageText += item.str + (item.hasEOL ? '\n' : ' ');
        if (text.length + pageText.length > MAX_TEXT)
          reject('Extracted content exceeds 60,000 characters');
      }
      if (!pageText.trim())
        reject('PDF contains a page without extractable text; scanned PDFs are unsupported');
      text += pageText.trimEnd() + '\n';
      page.cleanup();
    }
    return { text: text.trim() };
  } finally {
    await task.destroy();
  }
}

process.once('message', (input: { format: 'PDF' | 'XLSX'; bytes: Uint8Array }) => {
  void run(input);
});

async function run({ format, bytes }: { format: 'PDF' | 'XLSX'; bytes: Uint8Array }) {
  try {
    const result = await (format === 'PDF'
      ? pdf(Buffer.from(bytes))
      : spreadsheet(Buffer.from(bytes)));
    process.send?.({ result });
  } catch (error) {
    process.send?.({
      error:
        error instanceof Unsupported
          ? error.message
          : 'Invalid, encrypted or unsupported statement file',
    });
  }
}
