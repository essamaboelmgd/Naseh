import { Ban, BellRing, HandCoins } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import {
  messageFor,
  postAdminUsersByIdBlock,
  unwrap,
  type AdminUserDetail,
  type BlockUser,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { BroadcastForm } from '../BroadcastForm';
import { ChargeDialog } from '../ChargeDialog';
import { useUpdateUser } from '../hooks';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SwitchRow } from '../parts/form';
import { useAdminMutation } from '../parts/queries';

type Opened = 'charge' | 'notify' | 'block' | 'status' | 'role' | null;

export function UserActions({ detail, isSelf }: { detail: AdminUserDetail; isSelf: boolean }) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<Opened>(null);
  const { user } = detail;
  const update = useUpdateUser(user.id);
  const person = { id: user.id, label: user.name ?? user.phone ?? user.email ?? t('بدون اسم') };
  const suspended = user.status === 'SUSPENDED';
  const admin = user.role === 'ADMIN';
  const close = () => setOpened(null);
  const ask = (what: Opened) => {
    update.reset();
    setOpened(what);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => ask('charge')}>
        <HandCoins aria-hidden />
        {t('شحن مخصص')}
      </Button>
      <Button variant="secondary" onClick={() => ask('notify')}>
        <BellRing aria-hidden />
        {t('ابعت إشعار')}
      </Button>
      {!isSelf && (
        <>
          <Button variant="secondary" onClick={() => ask('status')}>
            {t(suspended ? 'رجّع الحساب' : 'أوقف الحساب')}
          </Button>
          <Button variant="secondary" onClick={() => ask('role')}>
            {t(admin ? 'شيل صلاحية الأدمن' : 'خليه أدمن')}
          </Button>
          {!admin && (
            <Button variant="danger" onClick={() => ask('block')}>
              <Ban aria-hidden />
              {t('احظر')}
            </Button>
          )}
        </>
      )}
      {opened === 'charge' && <ChargeDialog person={person} onClose={close} />}
      {opened === 'notify' && <BroadcastForm person={person} onClose={close} />}
      {opened === 'block' && <BlockUserDialog person={person} onClose={close} />}
      {opened === 'status' && (
        <ConfirmDialog
          title={t(suspended ? 'رجّع الحساب' : 'أوقف الحساب')}
          confirmLabel={t(suspended ? 'رجّع الحساب' : 'أوقف الحساب')}
          busy={update.isPending}
          error={update.error}
          onClose={close}
          onConfirm={() =>
            update.mutate({ status: suspended ? 'ACTIVE' : 'SUSPENDED' }, { onSuccess: close })
          }
        >
          {`${person.label}: ${t(
            suspended
              ? 'هيقدر يدخل على حسابه تاني.'
              : 'هيخرج من كل أجهزته ومش هيعرف يدخل لحد ما ترجّعه. بياناته بتفضل زي ما هي.',
          )}`}
        </ConfirmDialog>
      )}
      {opened === 'role' && (
        <ConfirmDialog
          title={t(admin ? 'شيل صلاحية الأدمن' : 'خليه أدمن')}
          confirmLabel={t(admin ? 'شيل صلاحية الأدمن' : 'خليه أدمن')}
          busy={update.isPending}
          error={update.error}
          onClose={close}
          onConfirm={() => update.mutate({ role: admin ? 'USER' : 'ADMIN' }, { onSuccess: close })}
        >
          {`${person.label}: ${t(
            admin
              ? 'مش هيشوف لوحة الأدمن بعد كده.'
              : 'هيشوف بيانات كل المستخدمين ويقدر يغيّر الأسعار والاشتراكات.',
          )}`}
        </ConfirmDialog>
      )}
    </div>
  );
}

function BlockUserDialog({
  person,
  onClose,
}: {
  person: { id: string; label: string };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [includeIp, setIncludeIp] = useState(false);
  const block = useAdminMutation(
    (body: BlockUser) => unwrap(postAdminUsersByIdBlock({ path: { id: person.id }, body })),
    onClose,
  );
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason.trim() && !block.isPending) block.mutate({ reason: reason.trim(), includeIp });
  };
  return (
    <Dialog open onClose={onClose} title={`${t('احظر')} ${person.label}`}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <p className="text-body text-ink-600">
          {t('حسابه هيتوقف، ورقمه وإيميله مش هيعملوا حساب جديد لحد ما تشيل الحظر.')}
        </p>
        <Input
          label={t('السبب')}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <SwitchRow
          label={t('احظر عنوان الـ IP كمان لمدة أسبوع')}
          hint={t('ممكن يمنع ناس تانية على نفس الشبكة.')}
          checked={includeIp}
          onChange={setIncludeIp}
        />
        <ErrorNote message={block.error ? messageFor(block.error) : null} />
        <Button
          type="submit"
          variant="danger"
          loading={block.isPending}
          disabled={!reason.trim() || block.isPending}
        >
          {t('احظر')}
        </Button>
      </form>
    </Dialog>
  );
}
