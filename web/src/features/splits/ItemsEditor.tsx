import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Plus, Trash2 } from 'lucide-react';
import { chipClass } from '@/components/ui/chip-style';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { newItem, toggleAssignee, type ItemDraft, type ParticipantDraft } from './split-form';

interface ItemsEditorProps {
  items: readonly ItemDraft[];
  participants: readonly ParticipantDraft[];
  error?: string | undefined;
  onChange: (items: ItemDraft[]) => void;
}

export function ItemsEditor({ items, participants, error, onChange }: ItemsEditorProps) {
  const { t: tr } = useTranslation();
  const update = (key: string, patch: Partial<ItemDraft>) => {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 text-body-strong">{tr('الأصناف')}</legend>
      <ul className="flex flex-col gap-4">
        {items.map((item, index) => (
          <li
            key={item.key}
            aria-label={say(`الصنف ${String(index + 1)}`, `Item ${String(index + 1)}`)}
            className="flex flex-col gap-3 rounded-md border border-line-default p-4"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3 sm:grid-cols-[minmax(0,1fr)_128px_80px]">
              <div className="col-span-2 sm:col-span-1">
                <Input
                  label={tr('اسم الصنف')}
                  value={item.name}
                  maxLength={60}
                  onChange={(event) => {
                    update(item.key, { name: event.target.value });
                  }}
                />
              </div>
              <Input
                label={tr('السعر')}
                inputMode="decimal"
                value={item.price}
                onChange={(event) => {
                  update(item.key, { price: event.target.value });
                }}
              />
              <Input
                label={tr('العدد')}
                inputMode="numeric"
                value={item.quantity}
                onChange={(event) => {
                  update(item.key, { quantity: event.target.value });
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption text-ink-600">{tr('اللي بياكله:')}</span>
              {participants.map((participant) => {
                const on = item.assignees.includes(participant.key);
                return (
                  <button
                    key={participant.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      update(item.key, toggleAssignee(item, participant.key));
                    }}
                    className={chipClass(on)}
                  >
                    {participant.isMe ? say('أنا', 'Me') : participant.name}
                  </button>
                );
              })}
              {items.length > 1 && (
                <button
                  type="button"
                  aria-label={say(
                    `امسح الصنف ${String(index + 1)}`,
                    `Remove item ${String(index + 1)}`,
                  )}
                  onClick={() => {
                    onChange(items.filter((entry) => entry.key !== item.key));
                  }}
                  className="ms-auto grid size-8 place-items-center rounded-full text-ink-600 hover:bg-bg-soft hover:text-danger-600"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-caption text-danger-600">
          {error}
        </p>
      )}
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        icon={<Plus className="size-4" />}
        onClick={() => {
          onChange([...items, newItem(participants.map((entry) => entry.key))]);
        }}
      >
        {tr('ضيف صنف')}
      </Button>
    </fieldset>
  );
}
