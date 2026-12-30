import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import { subscriptionSchema } from '../subscriptions/subscriptions.schemas.js';
import {
  availableOffer,
  methodsResponse,
  orderSchema,
  ordersResponse,
  placeOrderBody,
  quoteBody,
  quoteResponse,
  redeemBody,
} from './billing.schemas.js';
import type { BillingMethodService } from './methods.service.js';
import type { OfferService } from './offers.service.js';
import type { OrderService } from './orders.service.js';
import type { PlanAdminService } from './plans.service.js';
import type { PromoService } from './promo.service.js';

const tag = 'Billing';

export interface BillingServices {
  plans: PlanAdminService;
  methods: BillingMethodService;
  orders: OrderService;
  promos: PromoService;
  offers: OfferService;
}

export function billingEndpoints({ methods, orders, promos, offers }: BillingServices) {
  return [
    endpoint({
      method: 'get',
      path: '/methods',
      tag,
      summary: 'Where to send the money for a plan',
      access: 'user',
      response: methodsResponse,
      handler: () => methods.published(),
    }),
    endpoint({
      method: 'post',
      path: '/quote',
      tag,
      summary: 'What a plan costs, with a discount code if there is one',
      access: 'user',
      body: quoteBody,
      response: quoteResponse,
      handler: ({ auth, body }) => orders.quote(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/orders',
      tag,
      summary: 'My subscription requests, newest first',
      access: 'user',
      response: ordersResponse,
      handler: ({ auth }) => orders.mine(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/orders',
      tag,
      summary: 'Ask for a plan after sending the money; an admin confirms it',
      access: 'user',
      body: placeOrderBody,
      response: orderSchema,
      status: 201,
      handler: ({ auth, body }) => orders.place(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/orders/:id/cancel',
      tag,
      summary: 'Withdraw a request that is still waiting',
      access: 'user',
      params: idParams,
      response: ordersResponse,
      handler: ({ auth, params }) => orders.cancel(auth.userId, params.id),
    }),
    endpoint({
      method: 'post',
      path: '/redeem',
      tag,
      summary: 'Use a sign-up gift code',
      access: 'user',
      body: redeemBody,
      response: subscriptionSchema,
      handler: ({ auth, body }) => promos.redeemGift(auth.userId, body.code),
    }),
    endpoint({
      method: 'get',
      path: '/offer',
      tag,
      summary: 'The free period this person may take now, if any',
      access: 'user',
      response: availableOffer,
      handler: ({ auth }) => offers.available(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/offer/:id/claim',
      tag,
      summary: 'Take the offered free period',
      access: 'user',
      params: idParams,
      response: subscriptionSchema,
      handler: ({ auth, params }) => offers.claim(auth.userId, params.id),
    }),
  ];
}
