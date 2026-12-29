import { useTranslation } from '@/lib/i18n/useTranslation';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { controlClass } from '@/components/ui/field-style';
import { say } from '@/lib/i18n/ui-text';
import {
  ApiError,
  messageFor,
  type Account,
  type CaptureStatement,
  type StatementExtractInput,
  type StatementExtractResult,
} from '@/lib/api/client';
import { readCsv, validColumns } from './csv';
import { ExtractedReview, type ExtractedContent } from './ExtractedReview';
import { encodeStatement, statementFormat } from './statement-file';

type Preview = ReturnType<typeof readCsv> & { name: string; csv: string };
const FIELDS = [
  ['date', 'التاريخ'],
  ['amount', 'المبلغ'],
  ['title', 'الوصف (اختياري)'],
] as const;

export function CsvImport({
  accounts,
  busy,
  onImport,
  onExtract,
}: {
  accounts: Account[];
  busy: boolean;
  onImport: (body: CaptureStatement, name: string) => Promise<void>;
  onExtract: (body: StatementExtractInput) => Promise<StatementExtractResult>;
}) {
  const { t: tr } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const extractionId = useRef(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [accountId, setAccountId] = useState('');
  const [positiveIsIncome, setPositiveIsIncome] = useState(true);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [document, setDocument] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedContent | null>(null);
  const account = accounts.find((entry) => entry.id === accountId && !entry.archived);

  async function read(file: File | undefined) {
    if (!file) return;
    setError('');
    if (/\.(pdf|xlsx)$/i.test(file.name)) {
      try {
        statementFormat(file);
        setDocument(file);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : tr('الملف غير صالح.'));
      }
      return;
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError(tr('اختار ملف CSV أو PDF أو XLSX.'));
      return;
    }
    if (file.size > 240_000) {
      setError(tr('الملف أكبر من الحد المسموح.'));
      return;
    }
    setReading(true);
    try {
      const csv = await file.text();
      setPreview({ name: file.name, csv, ...readCsv(csv) });
      setAccountId('');
      setPositiveIsIncome(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : tr('مقدرناش نقرا الملف.'));
    } finally {
      setReading(false);
      if (input.current) input.current.value = '';
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!reading && !busy && !extracting) void read(event.dataTransfer.files[0]);
  }

  function closeDocument() {
    extractionId.current++;
    setDocument(null);
    setExtracting(false);
    setError('');
  }

  async function extract() {
    if (!document || extracting) return;
    const id = ++extractionId.current;
    setExtracting(true);
    setError('');
    try {
      const body = await encodeStatement(document);
      if (id !== extractionId.current) return;
      const result = await onExtract(body);
      if (id !== extractionId.current) return;
      setExtracted({ name: document.name, ...result });
      setDocument(null);
    } catch (failure) {
      if (id === extractionId.current) setError(messageFor(failure));
    } finally {
      if (id === extractionId.current) setExtracting(false);
    }
  }

  function changeColumn(field: keyof CaptureStatement['columns'], value: string) {
    setPreview((current) => {
      if (!current) return current;
      const columns = { ...current.columns };
      if (field === 'title' && value === '') delete columns.title;
      else columns[field] = value === '' ? -1 : Number(value);
      return { ...current, columns };
    });
  }

  async function submit() {
    if (!preview || !account || !validColumns(preview.columns)) return;
    setError('');
    try {
      await onImport(
        {
          csv: preview.csv,
          accountId: account.id,
          currency: account.currency,
          columns: preview.columns,
          positiveIsIncome,
        },
        preview.name,
      );
      setPreview(null);
    } catch (failure) {
      const row = failure instanceof ApiError ? failure.details?.row : undefined;
      setError(
        typeof row === 'number'
          ? say(
              `راجع بيانات الصف ${row}. التاريخ YYYY-MM-DD والمبلغ رقم موجب أو سالب.`,
              `Check row ${row}. The date must use YYYY-MM-DD and the amount must be positive or negative.`,
            )
          : messageFor(failure),
      );
    }
  }

  return (
    <>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => {
          setDragging(false);
        }}
        onDrop={drop}
        className={`flex flex-col items-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-brand-500 px-5 py-4 text-center ${dragging ? 'bg-brand-50' : 'bg-bg-surface'}`}
      >
        <span className="grid size-10 place-items-center rounded-full bg-brand-50 text-brand-600">
          <Upload className="size-5" aria-hidden />
        </span>
        <h2 className="text-h3">{tr('اسحب كشف حساب هنا')}</h2>
        <p className="text-caption text-ink-600">
          CSV · PDF · XLSX · {tr('راجع البيانات قبل الاستيراد')}
        </p>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label={tr('ملف CSV')}
          onChange={(event) => {
            void read(event.target.files?.[0]);
          }}
        />
        <Button
          variant="secondary"
          size="sm"
          disabled={reading || busy}
          icon={<FileSpreadsheet />}
          onClick={() => {
            input.current?.click();
          }}
        >
          {tr('اختار ملف CSV')}
        </Button>
        <input
          ref={documentInput}
          type="file"
          accept=".pdf,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          aria-label={tr('ملف PDF أو XLSX')}
          onChange={(event) => {
            void read(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || extracting}
          onClick={() => {
            documentInput.current?.click();
          }}
        >
          {tr('اختار PDF أو XLSX')}
        </Button>
        {error && !preview && (
          <p role="alert" className="text-caption text-danger-500">
            {error}
          </p>
        )}
      </div>
      <Dialog
        open={document !== null}
        title={tr('استخراج بيانات الكشف')}
        onClose={closeDocument}
        footer={
          <Button
            loading={extracting}
            onClick={() => {
              void extract();
            }}
          >
            {tr('ابعت للاستخراج والمراجعة')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="break-words text-body-strong">{document?.name}</p>
          <p className="text-caption text-ink-600">
            {tr('الملف هيتبعت للخادم لاستخراج النص أو الخلايا. راجع القيم والأعمدة قبل الاستيراد.')}
          </p>
          <p className="text-caption text-ink-600">
            {tr(
              'الحد 4 ميجابايت. PDF نصي حتى 20 صفحة، الصور والملفات المشفرة مش مدعومة. XLSX بورقة واحدة حتى 101 صف و50 عمود.',
            )}
          </p>
          {error && (
            <p role="alert" className="text-caption text-danger-500">
              {error}
            </p>
          )}
        </div>
      </Dialog>
      {extracted && (
        <ExtractedReview
          content={extracted}
          accounts={accounts}
          busy={busy}
          onClose={() => {
            setExtracted(null);
          }}
          onImport={onImport}
        />
      )}
      <Dialog
        open={preview !== null}
        onClose={() => {
          setPreview(null);
          setError('');
        }}
        title={tr('راجع أعمدة الكشف')}
        footer={
          <Button
            loading={busy}
            disabled={busy || !preview || !account || !validColumns(preview.columns)}
            onClick={() => {
              void submit();
            }}
          >
            {tr('استورد للمراجعة')}
          </Button>
        }
      >
        {preview && (
          <div className="flex flex-col gap-4">
            <p className="break-words text-body-strong">
              {say(
                `${preview.name} · ${preview.rows.length} صف`,
                `${preview.name} · ${preview.rows.length} rows`,
              )}
            </p>
            <label className="flex flex-col gap-1 text-caption-medium">
              {tr('حساب الكشف')}
              <select
                className={controlClass(false)}
                value={accountId}
                disabled={busy}
                onChange={(event) => {
                  setAccountId(event.target.value);
                }}
              >
                <option value="">{tr('اختار حساب')}</option>
                {accounts
                  .filter((entry) => !entry.archived)
                  .map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.currency}
                    </option>
                  ))}
              </select>
            </label>
            <p className="text-caption text-ink-600">
              {tr('حدد الأعمدة. التاريخ بصيغة YYYY-MM-DD والمبلغ برقم موجب أو سالب.')}
            </p>
            {FIELDS.map(([field, label]) => (
              <label key={field} className="flex flex-col gap-1 text-caption-medium">
                {label}
                <select
                  className={controlClass(false)}
                  value={preview.columns[field] ?? ''}
                  disabled={busy}
                  onChange={(event) => {
                    changeColumn(field, event.target.value);
                  }}
                >
                  <option value="">{tr('اختار عمود')}</option>
                  {preview.headers.map((header, index) => (
                    <option key={index} value={index}>
                      {index + 1} · {header}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="flex items-center gap-2 text-caption">
              <input
                type="checkbox"
                checked={positiveIsIncome}
                disabled={busy}
                onChange={(event) => {
                  setPositiveIsIncome(event.target.checked);
                }}
              />{' '}
              {tr('المبلغ الموجب دخل')}
            </label>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-caption">
                <thead>
                  <tr>
                    {preview.headers.map((header, index) => (
                      <th key={index} className="border-b border-line-default p-2 text-start">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 3).map((row, index) => (
                    <tr key={index}>
                      {row.map((cell, column) => (
                        <td key={column} className="border-b border-line-default p-2">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!validColumns(preview.columns) && (
              <p className="text-caption text-ink-600">
                {tr('اختار أعمدة مختلفة للتاريخ والمبلغ والوصف لو موجود.')}
              </p>
            )}
            {error && (
              <p role="alert" className="text-caption text-danger-500">
                {error}
              </p>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
