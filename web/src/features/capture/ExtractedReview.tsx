import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Field';
import { messageFor, type Account, type CaptureStatement } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';
import { parseCsv } from './csv';
import { mappedStatement } from './extracted-csv';

/** Extraction supplies text or cells only. The owner chooses and reviews all financial fields. */
export interface ExtractedContent {
  name: string;
  rows?: string[][];
  text?: string;
}

export function ExtractedReview({
  content,
  accounts,
  busy,
  onClose,
  onImport,
}: {
  content: ExtractedContent;
  accounts: Account[];
  busy: boolean;
  onClose: () => void;
  onImport: (body: CaptureStatement, name: string) => Promise<void>;
}) {
  const { t: tr } = useTranslation();
  const initialWidth = Math.max(3, ...(content.rows ?? []).map((row) => row.length));
  const [rows, setRows] = useState<string[][]>(() =>
    content.rows?.length
      ? content.rows.map((row) =>
          Array.from({ length: initialWidth }, (_, index) => row[index] ?? ''),
        )
      : [['', '', '']],
  );
  const [width, setWidth] = useState(initialWidth);
  const [split, setSplit] = useState(false);
  const [separator, setSeparator] = useState('');
  const [columns, setColumns] = useState<CaptureStatement['columns']>(
    content.rows?.length ? { date: -1, amount: -1 } : { date: 0, amount: 1, title: 2 },
  );
  const [skipHeader, setSkipHeader] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [sign, setSign] = useState('');
  const [review, setReview] = useState(false);
  const [error, setError] = useState('');
  const account = accounts.find((entry) => entry.id === accountId && !entry.archived);
  const data = skipHeader ? rows.slice(1) : rows;
  const tooLarge = width > 50 || data.length > 100;

  function splitText() {
    if (!content.text || !separator) return;
    try {
      const parsed =
        separator === ','
          ? parseCsv(content.text)
          : content.text
              .split(/\r?\n/)
              .filter((line) => line.trim())
              .map((line) =>
                separator === 'space'
                  ? line.trim().split(/\s+/)
                  : line.split(separator === 'tab' ? '\t' : separator),
              );
      const count = Math.max(0, ...parsed.map((row) => row.length));
      if (!parsed.length || parsed.length > 101 || count > 50)
        throw new Error(tr('السطور أو الأعمدة أكتر من الحد المسموح.'));
      setRows(parsed.map((row) => Array.from({ length: count }, (_, index) => row[index] ?? '')));
      setWidth(count);
      setColumns({ date: -1, amount: -1 });
      setSkipHeader(false);
      setSplit(true);
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : tr('مقدرناش نقسم النص.'));
    }
  }

  function changeCell(rowIndex: number, column: number, value: string) {
    setRows((current) =>
      current.map((row, index) =>
        index === rowIndex
          ? row.map((cell, cellIndex) => (cellIndex === column ? value : cell))
          : row,
      ),
    );
  }

  function changeColumn(field: keyof CaptureStatement['columns'], value: string) {
    setColumns((current) => {
      const next = { ...current };
      if (field === 'title' && value === '') delete next.title;
      else next[field] = value === '' ? -1 : Number(value);
      return next;
    });
  }

  function prepare() {
    if (!account || !sign) {
      setError(tr('اختار الحساب ومعنى المبلغ الموجب.'));
      return;
    }
    try {
      mappedStatement(data, columns, width, account, sign === 'income');
      setError('');
      setReview(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : tr('راجع البيانات.'));
    }
  }

  async function submit() {
    if (!account || !sign) return;
    try {
      const body = mappedStatement(data, columns, width, account, sign === 'income');
      await onImport(body, content.name);
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error && !('status' in failure) ? failure.message : messageFor(failure),
      );
    }
  }

  return (
    <Dialog
      open
      title={tr('راجع بيانات الكشف المستخرجة')}
      onClose={onClose}
      footer={
        review ? (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setReview(false);
                setError('');
              }}
            >
              {tr('عدّل البيانات')}
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                void submit();
              }}
            >
              {tr('وافق واستورد للمراجعة')}
            </Button>
          </>
        ) : (
          <Button disabled={busy || tooLarge} onClick={prepare}>
            {tr('راجع قبل الاستيراد')}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <p className="break-words text-body-strong">{content.name}</p>
        {content.text && (
          <div>
            <p className="mb-1 text-caption-medium">{tr('النص المستخرج')}</p>
            <pre
              dir="auto"
              className="max-h-48 overflow-auto rounded-field bg-bg-soft p-3 text-caption whitespace-pre-wrap"
            >
              {content.text}
            </pre>
            <p className="mt-1 text-caption text-ink-600">
              {tr(
                'استخراج PDF ممكن يفقد ترتيب الأعمدة. اكتب الصفوف بنفسك أو اختار فاصل وقسّم النص وراجع النتيجة.',
              )}
            </p>
            {!review && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Select
                  label={tr('الفاصل')}
                  placeholder={tr('اختار فاصل')}
                  value={separator}
                  options={[
                    { value: 'tab', label: 'Tab' },
                    { value: '|', label: '|' },
                    { value: ',', label: tr('فاصلة') },
                    { value: 'space', label: tr('مسافات') },
                  ]}
                  onChange={(event) => setSeparator(event.target.value)}
                />
                <Button size="sm" variant="secondary" disabled={!separator} onClick={splitText}>
                  {tr('قسّم السطور')}
                </Button>
                <p className="text-caption text-ink-600">{tr('التقسيم هيستبدل الصفوف الحالية.')}</p>
              </div>
            )}
          </div>
        )}
        {review ? (
          <>
            <p className="text-caption text-ink-600">
              {tr(
                'راجع القيم دي قبل إرسالها للاستيراد. الخادم هيتحقق منها قبل إضافتها لقائمة المراجعة.',
              )}
            </p>
            <p className="text-body-strong">
              {account?.name} · {account?.currency} ·{' '}
              {sign === 'income' ? tr('الموجب دخل') : tr('الموجب مصروف')}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-caption">
                <thead>
                  <tr>
                    <th>{tr('التاريخ')}</th>
                    <th>{tr('المبلغ')}</th>
                    <th>{tr('الوصف')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((row, index) => (
                    <tr key={index}>
                      <td className="p-2">{row[columns.date]}</td>
                      <td className="p-2">{row[columns.amount]}</td>
                      <td className="p-2">
                        {columns.title === undefined ? '' : row[columns.title]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <p className="text-caption text-ink-600">
              {tr('حدد الأعمدة وعدّل القيم بنفسك. التاريخ YYYY-MM-DD والمبلغ رقم موجب أو سالب.')}
            </p>
            {content.rows?.length || split ? (
              <label className="flex gap-2 text-caption">
                <input
                  type="checkbox"
                  checked={skipHeader}
                  onChange={(event) => {
                    setSkipHeader(event.target.checked);
                  }}
                />{' '}
                {tr('الصف الأول عناوين')}
              </label>
            ) : null}
            <div className="overflow-x-auto">
              <table className="w-full text-caption">
                <thead>
                  <tr>
                    {Array.from({ length: Math.min(width, 50) }, (_, index) => (
                      <th key={index} className="p-1">
                        {say(`عمود ${index + 1}`, `Column ${index + 1}`)}
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, column) => (
                        <td key={column} className="p-1">
                          <input
                            aria-label={say(
                              `صف ${rowIndex + 1} عمود ${column + 1}`,
                              `Row ${rowIndex + 1} column ${column + 1}`,
                            )}
                            className="w-28 rounded-xs bg-bg-soft p-2"
                            value={cell}
                            onChange={(event) => {
                              changeCell(rowIndex, column, event.target.value);
                            }}
                          />
                        </td>
                      ))}
                      <td>
                        <button
                          type="button"
                          className="text-caption text-danger-600"
                          onClick={() => {
                            setRows((current) => current.filter((_, index) => index !== rowIndex));
                          }}
                        >
                          {tr('احذف')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              disabled={tooLarge}
              onClick={() => {
                setRows((current) => [...current, Array<string>(width).fill('')]);
              }}
            >
              {tr('ضيف صف')}
            </Button>
            {(['date', 'amount', 'title'] as const).map((field) => (
              <Select
                key={field}
                label={
                  field === 'date'
                    ? tr('عمود التاريخ')
                    : field === 'amount'
                      ? tr('عمود المبلغ')
                      : tr('عمود الوصف (اختياري)')
                }
                placeholder={tr('اختار عمود')}
                value={String(columns[field] ?? '')}
                options={[
                  ...(field === 'title' ? [{ value: '', label: tr('من غير وصف') }] : []),
                  ...Array.from({ length: Math.min(width, 50) }, (_, index) => ({
                    value: String(index),
                    label: say(`عمود ${index + 1}`, `Column ${index + 1}`),
                  })),
                ]}
                onChange={(event) => changeColumn(field, event.target.value)}
              />
            ))}
            <Select
              label={tr('حساب الكشف')}
              placeholder={tr('اختار حساب')}
              value={accountId}
              options={accounts
                .filter((entry) => !entry.archived)
                .map((entry) => ({ value: entry.id, label: `${entry.name} · ${entry.currency}` }))}
              onChange={(event) => setAccountId(event.target.value)}
            />
            <Select
              label={tr('معنى المبلغ الموجب')}
              placeholder={tr('اختار المعنى')}
              value={sign}
              options={[
                { value: 'income', label: tr('دخل') },
                { value: 'expense', label: tr('مصروف') },
              ]}
              onChange={(event) => setSign(event.target.value)}
            />
            {tooLarge && (
              <p className="text-caption text-danger-600">
                {tr('الحد الأقصى 100 صف و50 عمود. احذف الصفوف غير المطلوبة.')}
              </p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-caption text-danger-600">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
