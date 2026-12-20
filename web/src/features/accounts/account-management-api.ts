import {
  deletePaymentMethodsById,
  getPaymentMethods as getMethods,
  patchPaymentMethodsById,
  postPaymentMethods,
  putAccountsOrder,
  unwrap,
  type GetPaymentMethodsResponse,
  type PostPaymentMethodsData,
} from '@/lib/api/client';

export type PaymentMethod = GetPaymentMethodsResponse['paymentMethods'][number];
export type PaymentMethodInput = NonNullable<PostPaymentMethodsData['body']>;

export const getPaymentMethods = () => unwrap(getMethods());

export const savePaymentMethod = (body: PaymentMethodInput, id?: string) =>
  id
    ? unwrap(patchPaymentMethodsById({ path: { id }, body }))
    : unwrap(postPaymentMethods({ body }));

export const removePaymentMethod = (id: string) =>
  unwrap(deletePaymentMethodsById({ path: { id } }));

export const orderAccounts = (accountIds: string[]) =>
  unwrap(putAccountsOrder({ body: { accountIds } }));
