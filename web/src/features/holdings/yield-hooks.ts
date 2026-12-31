import { useFinanceMutation } from '@/features/finance/hooks';
import {
  deleteHoldingsByIdRedemption,
  postHoldingsByIdRedeem,
  postHoldingsByIdYields,
  postHoldingsByIdYieldsByYieldIdCorrect,
  postHoldingsByIdYieldsByYieldIdVoid,
  unwrap,
  type PostHoldingsByIdRedeemData,
  type PostHoldingsByIdYieldsByYieldIdVoidData,
  type PostHoldingsByIdYieldsData,
} from '@/lib/api/client';

export type YieldInput = NonNullable<PostHoldingsByIdYieldsData['body']>;

export type DistributionWrite =
  | { action: 'record'; body: YieldInput }
  | { action: 'correct'; yieldId: string; body: YieldInput }
  | {
      action: 'void';
      yieldId: string;
      body: NonNullable<PostHoldingsByIdYieldsByYieldIdVoidData['body']>;
    }
  | { action: 'redeem'; body: NonNullable<PostHoldingsByIdRedeemData['body']> };

function send(id: string, write: DistributionWrite) {
  switch (write.action) {
    case 'record':
      return postHoldingsByIdYields({ path: { id }, body: write.body });
    case 'correct':
      return postHoldingsByIdYieldsByYieldIdCorrect({
        path: { id, yieldId: write.yieldId },
        body: write.body,
      });
    case 'void':
      return postHoldingsByIdYieldsByYieldIdVoid({
        path: { id, yieldId: write.yieldId },
        body: write.body,
      });
    case 'redeem':
      return postHoldingsByIdRedeem({ path: { id }, body: write.body });
  }
}

export const useUndoRedemption = (holdingId: string) =>
  useFinanceMutation(() => unwrap(deleteHoldingsByIdRedemption({ path: { id: holdingId } })));

export const useDistribution = (holdingId: string) =>
  useFinanceMutation((write: DistributionWrite) => unwrap(send(holdingId, write)));
