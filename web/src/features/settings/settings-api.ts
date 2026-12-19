import {
  deleteMe,
  getExportsTransactions,
  patchMe,
  unwrap,
  type TransactionExport,
  type UpdateProfile,
} from '@/lib/api/client';

export type Locale = NonNullable<UpdateProfile['locale']>;
export type Theme = NonNullable<UpdateProfile['theme']>;
export type Preferences = { locale: Locale; theme: Theme };
export type ExportFormat = 'csv' | 'xlsx';

export const savePreferences = (body: Partial<Preferences>) => unwrap(patchMe({ body }));
export const deleteAccount = async () => {
  await unwrap(deleteMe({ body: { confirmation: 'DELETE' } }));
};
export const exportTransactions = (format: ExportFormat) =>
  unwrap(getExportsTransactions({ query: { format } }));

export function downloadExport(file: TransactionExport) {
  const bytes = Uint8Array.from(atob(file.contentBase64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileName.replace(/[\\/]/g, '_');
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
