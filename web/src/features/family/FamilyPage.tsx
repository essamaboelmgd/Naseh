import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Lock, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { MEMBER_NOUN, countNoun } from '@/lib/plural';
import { useFamily } from './family-api';
import { FamilyFormDialog } from './FamilyFormDialog';
import { FamilyBudget, FamilyInvite, FamilyMembers, FamilyRecent } from './FamilyPanels';
import { FamilySettingsDialog } from './FamilySettingsDialog';

type Dialog = 'create' | 'join' | 'edit' | 'settings' | null;

export function FamilyPage() {
  const { t: tr, dir } = useTranslation();
  const query = useFamily();
  const [dialog, setDialog] = useState<Dialog>(null);
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  const family = query.data.family;
  const close = () => setDialog(null);
  const showInvite = () => {
    const panel = document.getElementById('family-invite');
    panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    panel?.querySelector('button')?.focus({ preventScroll: true });
  };
  return (
    <div dir={dir} className="flex flex-col gap-5">
      {family ? (
        <>
          <PageHeader
            title={family.name}
            description={say(
              `ميزانية البيت المشتركة · ${countNoun(family.members.length, MEMBER_NOUN)}`,
              `Shared household budget · ${countNoun(family.members.length, MEMBER_NOUN)}`,
            )}
            deskDescription
            className="mb-0!"
            action={
              <>
                <Button
                  data-tour="family"
                  variant="secondary"
                  icon={<Lock />}
                  onClick={() => setDialog('settings')}
                >
                  {tr('الصلاحيات')}
                </Button>
                {family.owner && (
                  <Button icon={<UserPlus />} onClick={showInvite}>
                    {tr('ادعي فرد')}
                  </Button>
                )}
              </>
            }
          />
          <FamilyBudget family={family} />
          <FamilyMembers family={family} />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
            <FamilyRecent family={family} />
            {family.owner ? (
              <FamilyInvite key={family.id} family={family} />
            ) : (
              <Card className="flex flex-col gap-3 p-5">
                <h2 className="text-h3">{tr('مشاركة المصاريف')}</h2>
                <p className="text-body text-ink-600">
                  {family.shareSpending
                    ? tr('إنت بتشارك مصاريفك مع العيلة.')
                    : tr('مصاريفك مخفية عن العيلة.')}
                </p>
                <Button variant="secondary" onClick={() => setDialog('settings')}>
                  {tr('الصلاحيات')}
                </Button>
              </Card>
            )}
          </div>
        </>
      ) : (
        <>
          <PageHeader
            title={tr('العيلة')}
            className="mb-0!"
            action={
              <>
                <Button variant="secondary" onClick={() => setDialog('join')}>
                  {tr('انضم لعيلة')}
                </Button>
                <Button data-tour="family" onClick={() => setDialog('create')}>
                  {tr('اعمل عيلة')}
                </Button>
              </>
            }
          />
          <Card>
            <EmptyState
              icon={<Users className="size-6" />}
              title={tr('ميزانية مشتركة للعيلة')}
              body={tr('اعمل عيلة أو انضم بكود دعوة. مشاركة مصاريفك مقفولة تلقائيًا.')}
            />
          </Card>
        </>
      )}
      {(dialog === 'create' || dialog === 'join') && (
        <FamilyFormDialog key={dialog} mode={dialog} onClose={close} />
      )}
      {dialog === 'edit' && family && (
        <FamilyFormDialog mode="edit" family={family} onClose={close} />
      )}
      {dialog === 'settings' && family && (
        <FamilySettingsDialog family={family} onClose={close} onEdit={() => setDialog('edit')} />
      )}
    </div>
  );
}
