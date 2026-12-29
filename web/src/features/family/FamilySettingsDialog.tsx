import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Toggle } from '@/components/ui/Toggle';
import { messageFor, type Family } from '@/lib/api/client';
import { useFamilyAction, type FamilyAction } from './family-api';

type Confirmation =
  | { type: 'sharing' | 'leave' | 'delete'; text: string }
  | { type: 'removeMember'; id: string; text: string };

export function FamilySettingsDialog({
  family,
  onClose,
  onEdit,
}: {
  family: Family;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t: tr } = useTranslation();
  const action = useFamilyAction();
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const run = (input: FamilyAction, close = false) => {
    action.mutate(input, {
      onSuccess: () => {
        setConfirm(null);
        if (close) onClose();
      },
    });
  };
  const confirmAction = () => {
    if (!confirm) return;
    if (confirm.type === 'sharing') run({ type: 'sharing', shareSpending: true });
    else if (confirm.type === 'removeMember') run({ type: 'removeMember', id: confirm.id });
    else run({ type: confirm.type }, true);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={confirm ? tr('تأكيد') : tr('الصلاحيات وإعدادات العيلة')}
      footer={
        confirm ? (
          <>
            <Button
              variant="secondary"
              disabled={action.isPending}
              onClick={() => {
                setConfirm(null);
                action.reset();
              }}
            >
              {tr('إلغاء')}
            </Button>
            <Button
              variant={confirm.type === 'sharing' ? 'brand' : 'danger'}
              loading={action.isPending}
              onClick={confirmAction}
            >
              {tr('أكد')}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            {tr('اقفل')}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-5">
        {confirm ? (
          <p className="text-body">{confirm.text}</p>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="text-body-strong">{tr('مشاركة مصاريفي')}</h3>
                <p className="text-caption text-ink-600">
                  {tr(
                    'لما تفعّل المشاركة، أعضاء العيلة يقدروا يشوفوا أسماء مصاريفك ومبالغها وتواريخها وإجماليها في ميزانية البيت. تقدر توقفها في أي وقت.',
                  )}
                </p>
              </div>
              <Toggle
                label={tr('مشاركة مصاريفي')}
                checked={family.shareSpending}
                disabled={action.isPending}
                onChange={(checked) => {
                  action.reset();
                  if (checked)
                    setConfirm({
                      type: 'sharing',
                      text: tr('هتشارك مصاريفك مع كل أعضاء العيلة. متأكد إنك عايز تفعّل المشاركة؟'),
                    });
                  else run({ type: 'sharing', shareSpending: false });
                }}
              />
            </div>
            <section className="flex flex-col gap-2">
              <h3 className="text-body-strong">{tr('أعضاء العيلة')}</h3>
              {family.members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-bg-soft p-3"
                >
                  <span className="text-caption-medium">
                    {member.name} · {member.shareSpending ? tr('بيشارك') : tr('مش بيشارك')}
                  </span>
                  {family.owner && !member.isMe && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        action.reset();
                        setConfirm({
                          type: 'removeMember',
                          id: member.id,
                          text: say(
                            `تشيل ${member.name} من العيلة؟`,
                            `Remove ${member.name} from the family?`,
                          ),
                        });
                      }}
                    >
                      {tr('شيل العضو')}
                    </Button>
                  )}
                </div>
              ))}
              <p className="text-caption text-ink-600">
                {tr('كل عضو بيتحكم في مشاركة مصاريفه بنفسه.')}
              </p>
            </section>
            {family.owner && (
              <Button variant="secondary" onClick={onEdit}>
                {tr('عدّل اسم وميزانية العيلة')}
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() => {
                action.reset();
                setConfirm(
                  family.owner
                    ? {
                        type: 'delete',
                        text: tr('حذف العيلة هيشيل كل الأعضاء وينهي الميزانية المشتركة. متأكد؟'),
                      }
                    : {
                        type: 'leave',
                        text: tr('هتخرج من العيلة ومصاريفك هتتوقف عن المشاركة معاهم. متأكد؟'),
                      },
                );
              }}
            >
              {family.owner ? tr('احذف العيلة') : tr('اخرج من العيلة')}
            </Button>
          </>
        )}
        {action.error && <ErrorNote message={messageFor(action.error)} />}
      </div>
    </Dialog>
  );
}
