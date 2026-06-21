import { describe, expect, it } from 'vitest';
import { MONTHLY, type Invoice, type SubscriberAllowance, type SubscriptionPlan } from '../src/model.js';
import { planCollections } from '../src/planner.js';

const now = 1_780_000_000;
const usdc = (n: number) => BigInt(n) * 1_000_000n;

const plan: SubscriptionPlan = {
  id: 'pro-monthly',
  merchant: 'merchant',
  mint: 'usdc',
  tokenSymbol: 'USDC',
  amountPerPeriodRaw: usdc(25),
  period: MONTHLY,
  gracePeriodSeconds: 3 * 24 * 60 * 60,
};

function allowance(overrides: Partial<SubscriberAllowance> = {}): SubscriberAllowance {
  return {
    subscriber: 'subscriber',
    delegatedToMerchant: plan.merchant,
    planId: plan.id,
    maxAmountPerPeriodRaw: usdc(30),
    currentPeriodStartedAt: now - MONTHLY.seconds,
    spentThisPeriodRaw: 0n,
    active: true,
    ...overrides,
  };
}

function invoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    planId: plan.id,
    subscriber: 'subscriber',
    periodStartedAt: now - MONTHLY.seconds,
    dueAt: now - 1,
    amountRaw: usdc(25),
    ...overrides,
  };
}

const policy = {
  now,
  minSecondsBeforeAllowanceExpiry: 24 * 60 * 60,
  maxCollectionsPerRun: 10,
};

describe('planCollections', () => {
  it('collects a due invoice covered by the recurring allowance', () => {
    const [action] = planCollections([plan], [allowance()], [invoice()], policy);
    expect(action).toMatchObject({
      kind: 'collect',
      sdkIntent: 'transferSubscription',
      reason: 'invoice is due and recurring allowance can cover it',
    });
  });

  it('alerts when remaining allowance cannot cover the invoice', () => {
    const [action] = planCollections(
      [plan],
      [allowance({ spentThisPeriodRaw: usdc(10), maxAmountPerPeriodRaw: usdc(25) })],
      [invoice()],
      policy,
    );
    expect(action).toMatchObject({
      kind: 'alert',
      reason: 'recurring allowance remaining balance is below invoice amount',
    });
  });

  it('skips invoices that are not due yet', () => {
    const [action] = planCollections([plan], [allowance()], [invoice({ dueAt: now + 60 })], policy);
    expect(action).toMatchObject({ kind: 'skip', reason: 'invoice is not due yet' });
  });

  it('alerts when the allowance is delegated to the wrong merchant', () => {
    const [action] = planCollections(
      [plan],
      [allowance({ delegatedToMerchant: 'attacker' })],
      [invoice()],
      policy,
    );
    expect(action).toMatchObject({
      kind: 'alert',
      reason: 'allowance is delegated to a different merchant authority',
    });
  });

  it('honors the batch safety cap', () => {
    const actions = planCollections(
      [plan],
      [allowance({ subscriber: 'a' }), allowance({ subscriber: 'b' })],
      [invoice({ subscriber: 'a' }), invoice({ subscriber: 'b' })],
      { ...policy, maxCollectionsPerRun: 1 },
    );
    expect(actions.map((a) => a.kind)).toEqual(['collect', 'skip']);
    expect(actions[1]).toMatchObject({ reason: 'batch safety cap reached' });
  });
});
