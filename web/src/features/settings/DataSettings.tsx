import { useQueryClient, useMutation } from '@tanstack/react-query';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { currentPush } from '@/features/push/browser-push';
import { clearAllDrafts } from '@/features/offline/draft-store';
import { useSignOut } from '@/features/auth/session-hooks';
import { ApiError, messageFor, session } from '@/lib/api/client';
import { SettingRow } from './SettingRow';
import { settingsCopy } from './settings-copy';
import {
  deleteAccount,
  downloadExport,
  exportTransactions,
  type ExportFormat,
} from './settings-api';

type Copy = ReturnType<typeof settingsCopy>;

export function DataSettings({ copy, exportAvailable }: { copy: Copy; exportAvailable: boolean }) {
  const [dialog, setDialog] = useState<'export' | 'delete' | null>(null);
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [confirmation, setConfirmation] = useState('');
  const [downloaded, setDownloaded] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const exportAction = useMutation({
    mutationFn: (format: ExportFormat) => exportTransactions(format),
    onSuccess: (file) => {
      downloadExport(file);
      setDownloaded(true);
      setDialog(null);
    },
  });
  const deleteAction = useMutation({
    mutationFn: deleteAccount,
    onSuccess: async () => {
      void currentPush()
        .then((subscription) => subscription?.unsubscribe())
        .catch(() => undefined);
      await clearAllDrafts().catch(() => undefined);
      session.clear();
      queryClient.clear();
      void navigate('/signin', { replace: true });
    },
  });

  const open = (next: 'export' | 'delete') => {
    exportAction.reset();
    deleteAction.reset();
    setConfirmation('');
    setFormat('csv');
    setDownloaded(false);
    setDialog(next);
  };
  const close = () => {
    if (!exportAction.isPending && !deleteAction.isPending) setDialog(null);
  };
  const error = dialog === 'export' ? exportAction.error : deleteAction.error;
  const recentSignIn =
    dialog === 'delete' &&
    error instanceof ApiError &&
    error.status === 403 &&
    error.details?.reason === 'RECENT_SIGN_IN_REQUIRED';

  return (
    <>
      <Card id="data" className="scroll-mt-6 border-danger-500 px-6 py-2">
        <SettingRow
          icon={Download}
          title={copy.export}
          note={exportAvailable ? copy.exportNote : copy.exportUnavailable}
        >
          <Button
            size="sm"
            variant="secondary"
            icon={<Download />}
            disabled={!exportAvailable}
            onClick={() => open('export')}
          >
            {copy.exportAction}
          </Button>
        </SettingRow>
        <SettingRow icon={Trash2} title={copy.deleteTitle} note={copy.deleteNote}>
          <Button size="sm" variant="danger" icon={<Trash2 />} onClick={() => open('delete')}>
            {copy.delete}
          </Button>
        </SettingRow>
        {downloaded && (
          <p role="status" className="text-caption text-brand-600">
            {copy.downloaded}
          </p>
        )}
      </Card>
      <Dialog
        open={dialog !== null}
        onClose={close}
        title={dialog === 'delete' ? copy.deleteTitle : copy.exportTitle}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={close}
              disabled={exportAction.isPending || deleteAction.isPending}
            >
              {copy.cancel}
            </Button>
            {dialog === 'delete' ? (
              <Button
                variant="danger"
                loading={deleteAction.isPending}
                disabled={confirmation !== 'DELETE' || deleteAction.isPending}
                onClick={() => deleteAction.mutate()}
              >
                {copy.confirmDelete}
              </Button>
            ) : (
              <Button loading={exportAction.isPending} onClick={() => exportAction.mutate(format)}>
                {copy.exportAction}
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {dialog === 'delete' ? (
            <>
              <p className="text-body">{copy.deletePrompt}</p>
              <Input
                label="DELETE"
                value={confirmation}
                dir="ltr"
                autoComplete="off"
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </>
          ) : (
            <>
              <p className="text-body">{copy.exportNote}</p>
              <Segmented
                label={copy.format}
                value={format}
                onChange={setFormat}
                options={[
                  { value: 'csv', label: 'CSV' },
                  { value: 'xlsx', label: 'Excel' },
                ]}
              />
            </>
          )}
          {recentSignIn ? (
            <div className="flex flex-col items-start gap-3">
              <p
                role="alert"
                className="rounded-field bg-danger-50 px-4 py-3 text-body text-danger-500"
              >
                {copy.recentSignIn}
              </p>
              <Button variant="secondary" onClick={() => void signOut().catch(() => undefined)}>
                {copy.signOutOnce}
              </Button>
            </div>
          ) : (
            <ErrorNote message={error ? messageFor(error) : null} />
          )}
        </div>
      </Dialog>
    </>
  );
}
