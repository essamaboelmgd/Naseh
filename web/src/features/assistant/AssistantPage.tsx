import { useTranslation } from '@/lib/i18n/useTranslation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LockKeyhole, Plus, Send, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FINANCE, useAccounts, useCategories } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { ApiError, messageFor } from '@/lib/api/client';
import { assistantApi, type AssistantAction, type AssistantContext } from './assistant-api';

type Exchange = {
  id: string;
  question: string;
  reply: string;
  action: AssistantAction | null;
  planLimited?: boolean;
};
type Conversation = { id: string; createdAt: string; exchanges: Exchange[] };

const suggestions = ['مصروفي الفترة دي كام؟', 'دخلي الفترة دي كام؟', 'متاحلي أصرف كام النهارده؟'];
const surface = 'rounded-[20px] border border-line-default bg-bg-surface';
const chip =
  'inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-brand-50 px-3.5 py-2 text-caption-medium text-brand-600 hover:bg-bg-soft disabled:opacity-50';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-sm bg-ink-900 px-4 py-2.5 text-caption-medium text-white hover:opacity-90 disabled:opacity-50';

function Insights({ data }: { data: AssistantContext | undefined }) {
  const { t: tr, dates } = useTranslation();
  const safe = data?.safeToSpend;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-h3">{tr('ناصح شايف إيه')}</h2>
      {safe ? (
        <>
          <div className={`${surface} flex flex-col gap-2.5 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-caption-medium text-ink-600">{tr('تقدر تصرف النهارده')}</span>
              <span className="rounded-pill bg-brand-50 px-2 py-1 text-micro text-brand-600">
                {tr('الخطة')}
              </span>
            </div>
            {safe.status === 'NO_INCOME' ? (
              <p className="text-caption text-ink-600">{tr('ضيف دخلك عشان نحسب المتاح.')}</p>
            ) : (
              <>
                <Money value={safe.availableToday} currency={data.currency} size="l" />
                {safe.dailyAllowance > 0 && (
                  <div className="h-2 overflow-hidden rounded-pill bg-bg-soft">
                    <div
                      className="h-full rounded-pill bg-brand-500"
                      style={{
                        width: `${Math.min(100, (safe.availableToday / safe.dailyAllowance) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
          <dl className="flex flex-col gap-1">
            {(
              [
                ['الدخل في الفترة', data.income],
                ['الصرف في الفترة', data.spending],
                ['حصة اليوم', Math.round(safe.dailyAllowance / 100) * 100],
              ] as const
            ).map(([label, amount]) => (
              <div
                key={label}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-caption"
              >
                <dt className="text-ink-600">{tr(label)}</dt>
                <dd>
                  <Money value={amount} currency={data.currency} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-micro text-ink-400">
            {dates.date(data.period.start)} – {dates.date(data.period.end)}
          </p>
        </>
      ) : (
        <p className="text-caption text-ink-600">{tr('ملخص الخطة غير متاح دلوقتي.')}</p>
      )}
      <p className="flex items-start gap-2 rounded-field bg-bg-soft p-3 text-caption text-ink-600">
        <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
        {tr('سؤالك وملخصك المالي وبعض بيانات الحسابات والفئات بتتبعت بعد موافقتك.')}
      </p>
    </div>
  );
}

function ActionCard({
  action,
  busy,
  accountName,
  categoryName,
  onChange,
}: {
  action: AssistantAction;
  busy: boolean;
  accountName: string | undefined;
  categoryName: string | undefined;
  onChange: (action: AssistantAction) => void;
}) {
  const { t: tr, dates } = useTranslation();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const inFlight = useRef(false);
  const { transaction } = action;
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setExpired(true);
      },
      Math.min(2_147_483_647, Math.max(0, new Date(action.expiresAt).getTime() - Date.now())),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [action.expiresAt]);
  async function run(kind: 'confirm' | 'undo') {
    if (inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError('');
    try {
      onChange(await assistantApi[kind](action.id));
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-field border border-line-default bg-bg-soft p-3">
      <p className="text-body-strong">
        {tr(transaction.type === 'EXPENSE' ? 'مصروف مقترح' : 'دخل مقترح')}
      </p>
      <p className="break-words text-body">{transaction.title}</p>
      <Money value={transaction.amount} currency={transaction.currency} />
      <p className="text-caption text-ink-600">{dates.date(transaction.occurredAt)}</p>
      <p className="break-words text-caption text-ink-600">
        {tr('الحساب:')} {accountName ?? transaction.accountId} · {tr('الفئة:')}{' '}
        {categoryName ?? transaction.categoryId}
      </p>
      {action.status === 'PENDING' && !expired && (
        <button
          type="button"
          className={primary}
          disabled={busy || working}
          onClick={() => void run('confirm')}
        >
          {tr('وافق وسجّل العملية')}
        </button>
      )}
      {expired && (
        <p className="text-caption text-ink-600">{tr('وقت الموافقة خلص. اطلب اقتراح جديد.')}</p>
      )}
      {action.status === 'CONFIRMED' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-brand-600">{tr('اتسجلت العملية')}</span>
          <button
            type="button"
            className={chip}
            disabled={busy || working}
            onClick={() => void run('undo')}
          >
            {tr('تراجع عن التسجيل')}
          </button>
        </div>
      )}
      {action.status === 'UNDONE' && (
        <p className="text-caption text-ink-600">{tr('تم التراجع عن التسجيل.')}</p>
      )}
      {error && (
        <p role="alert" className="text-caption text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function AssistantPage() {
  const { t: tr, dir, dates } = useTranslation();
  const context = useQuery({
    queryKey: [FINANCE, 'assistant-context'],
    queryFn: assistantApi.context,
  });
  const historyQuery = useQuery({
    queryKey: ['assistant-history'],
    queryFn: assistantApi.history,
    retry: false,
  });
  const accounts = useAccounts();
  const categories = useCategories();
  const queryClient = useQueryClient();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [review, setReview] = useState(false);
  const [consent, setConsent] = useState(false);
  const [remember, setRemember] = useState(false);
  const [clearReview, setClearReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [providerFailed, setDisabled] = useState(false);
  const disabled = providerFailed || !context.data;
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const historyPanel = useRef<HTMLDetailsElement>(null);
  const sending = useRef(false);
  const hydrated = useRef(false);
  const selected = conversations.find((item) => item.id === active);

  useEffect(() => {
    if (!historyQuery.data || hydrated.current) return;
    hydrated.current = true;
    const restored = historyQuery.data.items
      .map((item) => ({
        id: item.id,
        createdAt: item.createdAt,
        exchanges: [
          { id: item.id, question: item.message, reply: item.reply, action: item.action },
        ],
      }))
      .reverse();
    setConversations((old) => [...old, ...restored]);
  }, [historyQuery.data]);

  function choose(id: string | null) {
    setActive(id);
    setDraft('');
    setReview(false);
    setConsent(false);
    setRemember(false);
    setError('');
    if (historyPanel.current) historyPanel.current.open = false;
  }
  function prepare(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || busy || disabled) return;
    setReview(true);
    setConsent(false);
    setError('');
  }
  async function send() {
    const question = draft.trim();
    if (!consent || !review || !question || sending.current || disabled) return;
    sending.current = true;
    setBusy(true);
    setError('');
    const id = active ?? crypto.randomUUID();
    const history = (conversations.find((item) => item.id === id)?.exchanges ?? [])
      .filter((entry) => entry.question.trim() && entry.reply.trim())
      .slice(-50)
      .map((entry) => ({ message: entry.question, reply: entry.reply }));
    const exchangeId = crypto.randomUUID();
    const exchange: Exchange = { id: exchangeId, question, reply: '', action: null };
    setConversations((old) =>
      old.some((item) => item.id === id)
        ? old.map((item) =>
            item.id === id ? { ...item, exchanges: [...item.exchanges, exchange] } : item,
          )
        : [{ id, createdAt: new Date().toISOString(), exchanges: [exchange] }, ...old],
    );
    setActive(id);
    setDraft('');
    setReview(false);
    setConsent(false);
    const updateExchange = (changes: Partial<Exchange>) => {
      setConversations((old) =>
        old.map((item) => ({
          ...item,
          exchanges: item.exchanges.map((entry) =>
            entry.id === exchangeId ? { ...entry, ...changes } : entry,
          ),
        })),
      );
    };
    try {
      const answer = await assistantApi.ask(question, remember, history);
      updateExchange(answer);
      if (remember) void queryClient.invalidateQueries({ queryKey: ['assistant-history'] });
      setRemember(false);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'PLAN_LIMIT_REACHED') {
        updateExchange({ reply: tr('اسأل ناصح متاح مع بريميوم.'), planLimited: true });
      } else if (failure instanceof ApiError && failure.code === 'PROVIDER_DISABLED') {
        setDisabled(true);
        setDraft(question);
      } else setError(messageFor(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  async function clearHistory() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await assistantApi.clearHistory();
      queryClient.setQueryData(['assistant-history'], { items: [] });
      setConversations([]);
      setActive(null);
      setDraft('');
      setReview(false);
      setConsent(false);
      setRemember(false);
      setClearReview(false);
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }
  function updateAction(action: AssistantAction) {
    setConversations((old) =>
      old.map((item) => ({
        ...item,
        exchanges: item.exchanges.map((exchange) =>
          exchange.action?.id === action.id ? { ...exchange, action } : exchange,
        ),
      })),
    );
    void queryClient.invalidateQueries({ queryKey: [FINANCE] });
    void queryClient.invalidateQueries({ queryKey: ['assistant-history'] });
  }
  const history = (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        className={`${primary} mb-3 min-h-11 w-full`}
        disabled={busy}
        onClick={() => {
          choose(null);
        }}
      >
        <Plus className="size-[18px]" aria-hidden />
        {tr('محادثة جديدة')}
      </button>
      <p className="text-caption text-ink-400">{tr('المحادثات الأخيرة')}</p>
      {historyQuery.isError && (
        <p className="text-caption text-ink-600">
          {tr('تعذّر تحميل السجل.')}{' '}
          <button type="button" className="underline" onClick={() => void historyQuery.refetch()}>
            {tr('جرّب تاني')}
          </button>
        </p>
      )}
      {!conversations.length && (
        <p className="py-2 text-caption text-ink-600">{tr('لسه مفيش محادثات.')}</p>
      )}
      {conversations.map((item) => (
        <div key={item.id}>
          <p className="py-1 text-micro text-ink-400">{dates.day(item.createdAt)}</p>
          <button
            type="button"
            disabled={busy}
            aria-current={active === item.id ? 'true' : undefined}
            className={`w-full rounded-sm px-3 py-2.5 text-start text-body ${active === item.id ? 'bg-brand-50 text-brand-600' : 'text-ink-600 hover:bg-bg-soft'}`}
            onClick={() => {
              choose(item.id);
            }}
          >
            <span className="block truncate">{item.exchanges[0]?.question}</span>
          </button>
        </div>
      ))}
      {(conversations.length > 0 || Boolean(historyQuery.data?.items.length)) &&
        (clearReview ? (
          <div className="flex flex-col gap-2 rounded-field bg-bg-soft p-3 text-caption">
            <p>{tr('تمسح سجل المحادثات المحفوظ والظاهر هنا؟')}</p>
            <button
              type="button"
              className={primary}
              disabled={busy}
              onClick={() => void clearHistory()}
            >
              {tr('أكّد مسح السجل')}
            </button>
            <button
              type="button"
              className={chip}
              disabled={busy}
              onClick={() => {
                setClearReview(false);
              }}
            >
              {tr('إلغاء')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="self-start py-2 text-caption text-ink-600 underline"
            disabled={busy}
            onClick={() => {
              setClearReview(true);
            }}
          >
            {tr('امسح السجل')}
          </button>
        ))}
    </div>
  );
  return (
    <section dir={dir} aria-label={tr('اسأل ناصح')} className="flex min-w-0 flex-col gap-4">
      <h2 className="sr-only">{tr('اسأل ناصح')}</h2>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <aside
          aria-label={tr('المحادثات')}
          className="hidden rounded-md border border-line-default bg-bg-surface p-5 lg:order-2 lg:block"
        >
          {history}
        </aside>
        <details ref={historyPanel} className={`${surface} p-3 lg:hidden`}>
          <summary className="flex cursor-pointer items-center justify-between text-body-strong">
            {tr('المحادثات')} <ChevronDown className="size-4" aria-hidden />
          </summary>
          <div className="mt-3">{history}</div>
        </details>
        <div className="flex min-h-[min(620px,70dvh)] min-w-0 flex-col gap-4 rounded-md border border-line-default bg-bg-surface p-4 sm:p-5 lg:order-1">
          <div
            role="log"
            aria-label={tr('المحادثة')}
            aria-live="polite"
            className="flex flex-1 flex-col items-start gap-4"
          >
            {!selected && (
              <div className="flex flex-col items-start gap-2 py-4">
                <span className="grid size-10 place-items-center rounded-field bg-brand-50 text-brand-600">
                  <Sparkles className="size-5" aria-hidden />
                </span>
                <h2 className="text-h3">{tr('أهلاً، أنا ناصح')}</h2>
                <p className="text-body text-ink-600">
                  {tr('اسألني عن فلوسك أو اكتب عملية عشان أجهزها للمراجعة.')}
                </p>
              </div>
            )}
            {selected?.exchanges.map((exchange) => (
              <div key={exchange.id} className="flex w-full min-w-0 flex-col items-start gap-3">
                <p className="max-w-[90%] self-start rounded-md bg-ink-900 px-4 py-3 text-body break-words text-white">
                  {exchange.question}
                </p>
                {(exchange.reply || exchange.action) && (
                  <article className="flex w-full min-w-0 flex-col gap-3 rounded-md bg-bg-soft p-4">
                    <p className="text-body whitespace-pre-wrap break-words">{exchange.reply}</p>
                    {exchange.planLimited && (
                      <Link
                        to="/subscription"
                        className="self-start text-caption-medium text-brand-600 underline"
                      >
                        {tr('شوف بريميوم')}
                      </Link>
                    )}
                    {exchange.action && (
                      <ActionCard
                        action={exchange.action}
                        busy={busy}
                        accountName={
                          accounts.data?.accounts.find(
                            (account) => account.id === exchange.action?.transaction.accountId,
                          )?.name
                        }
                        categoryName={
                          categories.data?.categories.find(
                            (category) => category.id === exchange.action?.transaction.categoryId,
                          )?.name
                        }
                        onChange={updateAction}
                      />
                    )}
                  </article>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className={chip}
                disabled={busy || disabled}
                onClick={() => {
                  setDraft(suggestion);
                  setReview(false);
                  setConsent(false);
                  inputRef.current?.focus();
                }}
              >
                <Sparkles className="size-4" aria-hidden />
                {tr(suggestion)}
              </button>
            ))}
          </div>
          {disabled && (
            <div role="status" className="rounded-field bg-bg-soft p-3 text-caption">
              {tr('خدمة ناصح مش متاحة دلوقتي.')}{' '}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setDisabled(false);
                  void context.refetch();
                }}
              >
                {tr('جرّب تاني')}
              </button>
            </div>
          )}
          {review ? (
            <div className={`${surface} flex flex-col gap-3 p-4`}>
              <h2 className="text-body-strong">{tr('الموافقة على إرسال السؤال')}</h2>
              <p className="text-body whitespace-pre-wrap break-words">{draft}</p>
              <p className="text-caption text-ink-600">
                {tr(
                  'هيتبعت سؤالك وتاريخ اليوم وملخص الدخل والصرف والمتاح اليوم ومعرّفات وأسماء الحسابات والفئات والعملات وأنواع الفئات إلى مزوّد الذكاء الاصطناعي. راجع سؤالك قبل الإرسال.',
                )}
              </p>
              {context.data ? (
                <details className="rounded-field bg-bg-soft p-3">
                  <summary className="cursor-pointer text-caption-medium">
                    {tr('معاينة الملخص المالي المرسل')}
                  </summary>
                  <div className="mt-3">
                    <Insights data={context.data} />
                  </div>
                </details>
              ) : (
                <p className="text-caption text-ink-600">
                  {tr('الملخص المالي غير متاح للمعاينة دلوقتي.')}
                </p>
              )}
              <label className="flex items-start gap-2 text-caption">
                <input
                  type="checkbox"
                  checked={remember}
                  disabled={busy}
                  onChange={(event) => {
                    setRemember(event.target.checked);
                  }}
                />
                {tr('احفظ السؤال والإجابة عشان تلاقيهم بعدين')}
              </label>
              <label className="flex items-start gap-2 text-caption">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={busy}
                  onChange={(event) => {
                    setConsent(event.target.checked);
                  }}
                />
                {tr('أوافق على إرسال البيانات دي')}
              </label>
              <div className="flex flex-wrap gap-2">
                <Button loading={busy} disabled={!consent || busy} onClick={() => void send()}>
                  {tr('وافق وابعت')}
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setReview(false);
                    setConsent(false);
                  }}
                >
                  {tr('رجوع للتعديل')}
                </Button>
              </div>
            </div>
          ) : (
            <form
              data-tour="assistant"
              onSubmit={prepare}
              className="flex items-end gap-2 rounded-md bg-bg-soft p-2"
            >
              <textarea
                ref={inputRef}
                aria-label={tr('سؤالك لناصح')}
                rows={2}
                maxLength={2000}
                placeholder={tr('اسأل أي حاجة عن فلوسك، أو اكتب «قهوة 65 كاش»')}
                value={draft}
                disabled={busy || disabled}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                className="min-w-0 flex-1 resize-y bg-transparent px-2 py-1 text-body placeholder:text-ink-400"
              />
              <button
                type="submit"
                aria-label={tr('راجع الإرسال')}
                disabled={!draft.trim() || busy || disabled}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 text-white disabled:opacity-50"
              >
                <Send className="size-5" aria-hidden />
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="text-caption text-danger-600">
              {error}
            </p>
          )}
          <p className="text-center text-micro text-ink-400">
            {tr(
              'ناصح بيرد على أسئلة الفلوس واستخدام التطبيق بس، وبيفتكر المحادثة اللي مفتوحة كلها.',
            )}
          </p>
        </div>
        <details className={`${surface} p-3 lg:order-3 lg:col-span-2`}>
          <summary className="flex cursor-pointer items-center justify-between text-body-strong">
            {tr('ناصح شايف إيه')} <ChevronDown className="size-4" aria-hidden />
          </summary>
          <div className="mt-3">
            <Insights data={context.data} />
          </div>
        </details>
      </div>
    </section>
  );
}
