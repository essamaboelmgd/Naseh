import { z } from 'zod';
import { isoDate, pagination, pageMeta } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema } from '../../lib/money.js';
import { createTransactionBody } from '../transactions/transactions.schemas.js';

export const captureSource = z.enum(['SMS', 'STATEMENT', 'RECEIPT', 'VOICE']);
export const captureStatus = z.enum(['PENDING', 'CONFIRMED', 'DISMISSED']);
const fields = {
  source: captureSource,
  type: z.enum(['EXPENSE', 'INCOME']),
  amount: amountSchema,
  currency: currencySchema,
  occurredAt: isoDate,
  title: z.string().trim().min(1).max(60).optional(),
  sender: z.string().trim().min(1).max(80).optional(),
  accountId: z.uuid().optional(),
};
export const candidateInput = z
  .object({
    ...fields,
    externalId: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .meta({ id: 'CaptureInput' });
export const captureImportBody = z
  .object({
    items: z.array(candidateInput).min(1).max(100),
  })
  .strict()
  .meta({ id: 'CaptureImport' });
export const smsPreviewBody = z
  .object({
    sender: z.string().trim().min(1).max(80),
    text: z.string().trim().min(1).max(4000),
    receivedAt: isoDate,
  })
  .strict()
  .meta({ id: 'SmsPreviewInput' });
const balanceAfter = z
  .number()
  .int()
  .nullable()
  .describe('Account balance in piastres the bank reported after the transaction');
const counterparty = z
  .string()
  .nullable()
  .describe('Payer, payee or merchant named in the message');
export const smsPreviewResult = z
  .object({
    candidate: z.union([candidateInput, z.null()]),
    reason: z.enum(['UNRECOGNIZED', 'AMBIGUOUS']).nullable(),
    balanceAfter,
    counterparty,
  })
  .meta({ id: 'SmsPreviewResult' });
export const receiptPreviewBody = z
  .object({ text: z.string().trim().min(1).max(20000) })
  .strict()
  .meta({ id: 'ReceiptPreviewInput' });
const confidence = z.number().min(0).max(1);
export const receiptPreviewResult = z
  .object({
    total: z.object({ amount: amountSchema, confidence }).nullable(),
    date: z.object({ date: z.string(), confidence }).nullable(),
    merchant: z.object({ name: z.string(), confidence }).nullable(),
    currency: z.object({ code: currencySchema, confidence }),
  })
  .meta({ id: 'ReceiptPreviewResult' });
export const candidateSchema = z
  .object({
    ...fields,
    id: z.uuid(),
    status: captureStatus,
    title: fields.title.unwrap().nullable(),
    sender: fields.sender.unwrap().nullable(),
    accountId: z.uuid().nullable(),
    transactionId: z.uuid().nullable(),
    balanceAfter,
    counterparty,
    createdAt: isoDate,
  })
  .meta({ id: 'CaptureCandidate' });
export const capturePage = pageMeta
  .extend({ items: z.array(candidateSchema) })
  .meta({ id: 'CapturePage' });
export const captureQuery = pagination.extend({
  status: captureStatus.default('PENDING'),
  source: captureSource.optional(),
});
export const captureImportResult = z
  .object({
    items: z.array(candidateSchema),
    duplicateCount: z.number().int(),
  })
  .meta({ id: 'CaptureImportResult' });
const column = z.number().int().min(0).max(49);
export const statementBody = z
  .object({
    csv: z.string().min(1).max(60_000),
    accountId: z.uuid(),
    currency: currencySchema,
    columns: z.object({ date: column, amount: column, title: column.optional() }).strict(),
    positiveIsIncome: z.boolean().default(true),
  })
  .strict()
  .meta({ id: 'CaptureStatement' });
export const confirmBody = createTransactionBody
  .omit({ excludeFromStats: true, toAccountId: true, toAmount: true, fee: true })
  .extend({ type: z.enum(['EXPENSE', 'INCOME']) })
  .strict()
  .meta({ id: 'ConfirmCapture' });
export const MAX_STATEMENT_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_STATEMENT_BASE64 = Math.ceil(MAX_STATEMENT_FILE_BYTES / 3) * 4;
export const statementExtractBody = z
  .object({
    format: z.enum(['PDF', 'XLSX']),
    base64: z
      .string()
      .min(4)
      .max(MAX_STATEMENT_BASE64)
      .describe('Canonical base64, at most 4 MiB decoded'),
  })
  .strict()
  .meta({ id: 'StatementExtractInput' });
export const statementExtractResult = z
  .union([
    z.object({ rows: z.array(z.array(z.string()).max(50)).max(101) }).strict(),
    z.object({ text: z.string().max(60_000) }).strict(),
  ])
  .meta({ id: 'StatementExtractResult' });

export const MAX_SYNC_MESSAGES = 200;
const senderName = z.string().trim().min(1).max(80);
export const bankSenderSchema = z
  .object({
    id: z.uuid(),
    sender: z.string().describe('The sender name as the user typed it'),
    defaultAccountId: z.uuid().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'BankSender' });
export const smsSettingsSchema = z
  .object({
    autoRecord: z.boolean(),
    consentedAt: isoDate.nullable().describe('When the user turned auto-record on'),
    senders: z.array(bankSenderSchema),
    maxSenders: z.number().int().nullable().describe('null means unlimited'),
  })
  .meta({ id: 'SmsSettings' });
export const autoRecordBody = z
  .object({ enabled: z.boolean() })
  .strict()
  .meta({ id: 'SmsAutoRecordInput' });
export const bankSenderBody = z
  .object({ sender: senderName, defaultAccountId: z.uuid().nullish() })
  .strict()
  .meta({ id: 'BankSenderInput' });
export const bankSenderUpdateBody = z
  .object({ defaultAccountId: z.uuid().nullable() })
  .strict()
  .meta({ id: 'BankSenderUpdate' });
export const smsSyncBody = z
  .object({
    messages: z
      .array(
        z
          .object({
            sender: senderName,
            text: z.string().trim().min(1).max(4000),
            receivedAt: isoDate,
          })
          .strict(),
      )
      .min(1)
      .max(MAX_SYNC_MESSAGES),
  })
  .strict()
  .meta({ id: 'SmsSyncInput' });
export const smsSyncResult = z
  .object({
    recorded: z.number().int().describe('Transactions created straight away'),
    pending: z.number().int().describe('New candidates waiting for review'),
    duplicates: z
      .number()
      .int()
      .describe('Messages already seen, or about a transaction already captured'),
    ignored: z
      .number()
      .int()
      .describe('Unregistered senders and messages with no clear transaction'),
    pendingTotal: z.number().int().describe('All SMS candidates still waiting for review'),
  })
  .meta({ id: 'SmsSyncResult' });
