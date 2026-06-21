import type { CollectionAction, SubscriptionPlan } from './model.js';

export type SdkStep = {
  label: string;
  sdkMethod: string;
  why: string;
};

/**
 * Maps the demo's agent actions to the official @solana/subscriptions client calls.
 *
 * The demo keeps this adapter side-effect-free so it can run without a wallet or RPC.
 * In a production bot, replace these descriptors with real calls to SubscriptionsClient:
 *
 *   import { SubscriptionsClient } from '@solana/subscriptions';
 *   await client.createPlan(...)
 *   await client.subscribe(...)
 *   await client.transferSubscription(...)
 */
export function describeSdkFlow(plan: SubscriptionPlan, action: CollectionAction): SdkStep[] {
  return [
    {
      label: 'merchant publishes a plan',
      sdkMethod: 'createPlan',
      why: `Create plan ${plan.id} for ${plan.tokenSymbol} ${plan.amountPerPeriodRaw.toString()} every ${plan.period.label}.`,
    },
    {
      label: 'subscriber accepts the plan',
      sdkMethod: 'subscribe',
      why: 'Subscriber creates a subscription delegation PDA tied to the merchant plan terms.',
    },
    {
      label: 'agent collects a due invoice',
      sdkMethod: action.sdkIntent,
      why: `Collect ${action.amountRaw.toString()} raw units from ${action.subscriber} only after policy checks pass.`,
    },
  ];
}
