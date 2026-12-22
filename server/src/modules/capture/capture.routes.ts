import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  captureImportBody,
  captureImportResult,
  capturePage,
  captureQuery,
  candidateSchema,
  confirmBody,
  receiptPreviewBody,
  receiptPreviewResult,
  smsPreviewBody,
  smsPreviewResult,
  statementBody,
  statementExtractBody,
  statementExtractResult,
} from './capture.schemas.js';
import type { CaptureService } from './capture.service.js';
import { suggestFromReceipt } from './receipt.js';
import { previewSms } from './sms.js';

const tag = 'Capture';

export function captureEndpoints(capture: CaptureService) {
  return [
    endpoint({
      method: 'get',
      path: '/capture',
      tag,
      summary: 'List capture candidates',
      access: 'user',
      query: captureQuery,
      response: capturePage,
      handler: ({ auth, query }) => capture.list(auth.userId, query),
    }),
    endpoint({
      method: 'post',
      path: '/capture/sms/preview',
      tag,
      summary: 'Preview an explicitly selected bank message without storing its text',
      access: 'user',
      body: smsPreviewBody,
      response: smsPreviewResult,
      handler: ({ body }) => Promise.resolve(previewSms(body)),
    }),
    endpoint({
      method: 'post',
      path: '/capture/receipt/preview',
      tag,
      summary: 'Suggest amount, date and merchant from receipt text without storing it',
      access: 'user',
      body: receiptPreviewBody,
      response: receiptPreviewResult,
      handler: ({ body }) => Promise.resolve(suggestFromReceipt(body.text)),
    }),
    endpoint({
      method: 'post',
      path: '/capture/import',
      tag,
      summary: 'Stage structured candidates',
      access: 'user',
      body: captureImportBody,
      response: captureImportResult,
      handler: ({ auth, body }) => capture.stage(auth.userId, body.items),
    }),
    endpoint({
      method: 'post',
      path: '/capture/statement/extract',
      tag,
      summary: 'Extract raw statement content for manual review',
      access: 'user',
      body: statementExtractBody,
      response: statementExtractResult,
      handler: ({ auth, body }) => capture.extract(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/capture/statement',
      tag,
      summary: 'Stage mapped CSV statement rows',
      access: 'user',
      body: statementBody,
      response: captureImportResult,
      handler: ({ auth, body }) => capture.statement(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/capture/:id/confirm',
      tag,
      summary: 'Confirm one reviewed candidate',
      access: 'user',
      params: idParams,
      body: confirmBody,
      response: candidateSchema,
      handler: ({ auth, params, body }) => capture.confirm(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'post',
      path: '/capture/:id/dismiss',
      tag,
      summary: 'Dismiss one candidate',
      access: 'user',
      params: idParams,
      response: candidateSchema,
      handler: ({ auth, params }) => capture.dismiss(auth.userId, params.id),
    }),
  ];
}
