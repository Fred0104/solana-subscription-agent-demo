export type UnixSeconds = number;

export type BillingPeriod = {
  /** Human label for logs, e.g. "monthly". */
  label: string;
  /** Period length in seconds. */
  seconds: number;
};

export type SubscriptionPlan = {
  id: string;
  merchant: string;
  mint: string;
  tokenSymbol: string;
  amountPerPeriodRaw: bigint;
  period: BillingPeriod;
  gracePeriodSeconds: number;
};

export type SubscriberAllowance = {
  subscriber: string;
  delegatedToMerchant: string;
  planId: string;
  /** Recurring allowance limit per period. Mirrors Solana recurring delegation semantics. */
  maxAmountPerPeriodRaw: bigint;
  /** Start of the current allowance window. */
  currentPeriodStartedAt: UnixSeconds;
  spentThisPeriodRaw: bigint;
  expiresAt?: UnixSeconds;
  active: boolean;
};

export type Invoice = {
  planId: string;
  subscriber: string;
  periodStartedAt: UnixSeconds;
  dueAt: UnixSeconds;
  amountRaw: bigint;
  paidAt?: UnixSeconds;
};

export type AgentPolicy = {
  now: UnixSeconds;
  /** Avoid collecting too close to expiry because a real bot may fail and need retry time. */
  minSecondsBeforeAllowanceExpiry: number;
  /** Optional safety cap for one batch. */
  maxCollectionsPerRun: number;
};

export type CollectionAction = {
  kind: 'collect';
  planId: string;
  subscriber: string;
  amountRaw: bigint;
  reason: string;
  sdkIntent: 'transferSubscription';
};

export type SkipAction = {
  kind: 'skip';
  planId: string;
  subscriber: string;
  reason: string;
};

export type AlertAction = {
  kind: 'alert';
  planId: string;
  subscriber: string;
  reason: string;
};

export type AgentAction = CollectionAction | SkipAction | AlertAction;

export function formatToken(raw: bigint, decimals = 6): string {
  const scale = 10n ** BigInt(decimals);
  const whole = raw / scale;
  const fraction = (raw % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export const MONTHLY: BillingPeriod = {
  label: 'monthly',
  seconds: 30 * 24 * 60 * 60,
};
