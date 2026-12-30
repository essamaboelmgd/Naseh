import { useMutation } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { TextArea } from '@/components/ui/TextArea';
import { GOVERNORATES, type Governorate } from '@/features/waitlist/governorates';
import {
  messageFor,
  postAdminBroadcasts,
  postAdminBroadcastsPreview,
  unwrap,
  type BroadcastPreviewInput,
} from '@/lib/api/client';
import { USER_NOUN, countNoun } from '@/lib/plural';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { AUDIENCES, DESTINATIONS, type Audience } from './broadcast-options';
import { PersonPicker, type ChargePerson } from './parts/PersonPicker';
import { useAdminMutation } from './parts/queries';

const MAX_TITLE = 120;
const MAX_BODY = 500;
const GOVERNORATE_CODES = Object.keys(GOVERNORATES) as Governorate[];

export function BroadcastForm({
  onClose,
  person,
}: {
  onClose: () => void;
  /** Starts the message for one person. */
  person?: ChargePerson;
}) {
  const { t } = useTranslation();
  const [id] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [audience, setAudience] = useState<Audience>(person ? 'SELECTED' : 'ALL');
  const [governorate, setGovernorate] = useState<Governorate>('cairo');
  const [people, setPeople] = useState<readonly ChargePerson[]>(person ? [person] : []);
  const target: BroadcastPreviewInput =
    audience === 'GOVERNORATE'
      ? { audience, governorate }
      : audience === 'SELECTED'
        ? { audience, userIds: people.map((item) => item.id) }
        : { audience };
  const preview = useMutation({
    mutationFn: () => unwrap(postAdminBroadcastsPreview({ body: target })),
  });
  const send = useAdminMutation(
    () =>
      unwrap(
        postAdminBroadcasts({
          body: { id, title: title.trim(), body: body.trim(), link: link || null, ...target },
        }),
      ),
    onClose,
  );
  const recipients = preview.data?.recipients;
  const reviewing = recipients !== undefined;
  const ready =
    title.trim() !== '' && body.trim() !== '' && (audience !== 'SELECTED' || people.length > 0);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || preview.isPending || send.isPending) return;
    if (reviewing) send.mutate(undefined);
    else preview.mutate();
  };
  const problem = preview.error ?? send.error;
  return (
    <Dialog open onClose={onClose} title={t('إشعار جديد')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {reviewing ? (
          <>
            <div className="rounded-field border border-line-default p-4" dir="auto">
              <p className="text-body-strong break-words">{title.trim()}</p>
              <p className="text-body break-words whitespace-pre-line text-ink-600">
                {body.trim()}
              </p>
            </div>
            <p role="status" className="text-body">
              {recipients === 0
                ? t('محدش هيوصله الإشعار ده. غيّر الناس اللي هتبعتلهم.')
                : `${t('هيوصل دلوقتي لـ')} ${countNoun(recipients, USER_NOUN)}، ${t('ومش هينفع يرجع بعد ما يتبعت.')}`}
            </p>
          </>
        ) : (
          <>
            <Input
              label={t('العنوان')}
              maxLength={MAX_TITLE}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TextArea
              label={t('الكلام')}
              maxLength={MAX_BODY}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              hint={`${body.length} / ${MAX_BODY}`}
            />
            <Select
              label={t('يتبعت لمين')}
              value={audience}
              onChange={(event) => setAudience(event.target.value as Audience)}
              options={(Object.keys(AUDIENCES) as Audience[]).map((value) => ({
                value,
                label: t(AUDIENCES[value]),
              }))}
            />
            {audience === 'GOVERNORATE' && (
              <Select
                label={t('المحافظة')}
                value={governorate}
                onChange={(event) => setGovernorate(event.target.value as Governorate)}
                options={GOVERNORATE_CODES.map((value) => ({
                  value,
                  label: t(GOVERNORATES[value]),
                }))}
              />
            )}
            {audience === 'SELECTED' && <PeopleField people={people} onChange={setPeople} />}
            <Select
              label={t('لما يضغط عليه يفتح')}
              value={link}
              onChange={(event) => setLink(event.target.value)}
              options={DESTINATIONS.map((item) => ({ value: item.value, label: t(item.label) }))}
            />
          </>
        )}
        <ErrorNote message={problem ? messageFor(problem) : null} />
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            loading={preview.isPending || send.isPending}
            disabled={!ready || recipients === 0 || preview.isPending || send.isPending}
          >
            {t(reviewing ? 'ابعت الإشعار' : 'راجع قبل الإرسال')}
          </Button>
          {reviewing && (
            <Button
              variant="ghost"
              disabled={send.isPending}
              onClick={() => {
                preview.reset();
                send.reset();
              }}
            >
              {t('عدّل')}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

function PeopleField({
  people,
  onChange,
}: {
  people: readonly ChargePerson[];
  onChange: (people: readonly ChargePerson[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      {people.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {people.map((person) => (
            <li
              key={person.id}
              className="flex items-center gap-1 rounded-pill bg-bg-soft ps-4 text-caption-medium"
            >
              <bdi>{person.label}</bdi>
              <button
                type="button"
                aria-label={`${t('شيل')} ${person.label}`}
                className="grid size-11 place-items-center rounded-full text-ink-600 hover:text-ink-900"
                onClick={() => onChange(people.filter((item) => item.id !== person.id))}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <PersonPicker
        person={null}
        onPick={(person) => {
          if (person && !people.some((item) => item.id === person.id))
            onChange([...people, person]);
        }}
      />
    </div>
  );
}
