import {
  getCapture,
  getCaptureSmsSettings,
  putCaptureSmsAutoRecord,
  postCaptureByIdConfirm,
  postCaptureByIdDismiss,
  postCaptureImport,
  postCaptureSmsPreview,
  postCaptureStatement,
  postCaptureStatementExtract,
  unwrap,
  type CaptureCandidate,
  type CaptureInput,
  type CaptureStatement,
  type ConfirmCapture,
  type SmsPreviewInput,
  type StatementExtractInput,
} from '@/lib/api/client';

export const captureApi = {
  list: (status: CaptureCandidate['status'], page: number, source?: CaptureCandidate['source']) =>
    unwrap(getCapture({ query: { status, page, pageSize: 20, ...(source ? { source } : {}) } })),
  confirm: (id: string, body: ConfirmCapture) =>
    unwrap(postCaptureByIdConfirm({ path: { id }, body })),
  dismiss: (id: string) => unwrap(postCaptureByIdDismiss({ path: { id } })),
  stage: (item: CaptureInput) => unwrap(postCaptureImport({ body: { items: [item] } })),
  previewSms: (body: SmsPreviewInput) => unwrap(postCaptureSmsPreview({ body })),
  statement: (body: CaptureStatement) => unwrap(postCaptureStatement({ body })),
  extract: (body: StatementExtractInput) => unwrap(postCaptureStatementExtract({ body })),
  smsSettings: () => unwrap(getCaptureSmsSettings()),
  setSmsAutoRecord: (enabled: boolean) => unwrap(putCaptureSmsAutoRecord({ body: { enabled } })),
};
