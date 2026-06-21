import { MONTHLY, formatToken, type Invoice, type SubscriberAllowance, type SubscriptionPlan } from './model.js';
import { planCollections } from './planner.js';
import { describeSdkFlow } from './sdk-flow.js';

const now = 1_780_000_000;
const usdc = (n: number) => BigInt(n) * 1_000_000n;

const plans: SubscriptionPlan[] = [
  {
    id: 'ai-research-pro-monthly',
    merchant: 'Merchant111111111111111111111111111111111111',
    mint: 'USDC111111111111111111111111111111111111111',
    tokenSymbol: 'USDC',
    amountPerPeriodRaw: usdc(25),
    period: MONTHLY,
    gracePeriodSeconds: 3 * 24 * 60 * 60,
  },
];

const allowances: SubscriberAllowance[] = [
  {
    subscriber: 'SubscriberGood111111111111111111111111111',
    delegatedToMerchant: plans[0]!.merchant,
    planId: plans[0]!.id,
    maxAmountPerPeriodRaw: usdc(30),
    currentPeriodStartedAt: now - MONTHLY.seconds,
    spentThisPeriodRaw: 0n,
    expiresAt: now + 90 * 24 * 60 * 60,
    active: true,
  },
  {
    subscriber: 'SubscriberNeedsTopup11111111111111111111',
    delegatedToMerchant: plans[0]!.merchant,
    planId: plans[0]!.id,
    maxAmountPerPeriodRaw: usdc(25),
    currentPeriodStartedAt: now - MONTHLY.seconds,
    spentThisPeriodRaw: usdc(10),
    active: true,
  },
];

const invoices: Invoice[] = [
  {
    planId: plans[0]!.id,
    subscriber: allowances[0]!.subscriber,
    periodStartedAt: now - MONTHLY.seconds,
    dueAt: now - 60,
    amountRaw: usdc(25),
  },
  {
    planId: plans[0]!.id,
    subscriber: allowances[1]!.subscriber,
    periodStartedAt: now - MONTHLY.seconds,
    dueAt: now - 60,
    amountRaw: usdc(25),
  },
];

const actions = planCollections(plans, allowances, invoices, {
  now,
  minSecondsBeforeAllowanceExpiry: 24 * 60 * 60,
  maxCollectionsPerRun: 10,
});

console.log('Solana subscriptions allowance-agent demo');
console.log('================================================');

for (const action of actions) {
  if (action.kind === 'collect') {
    console.log(`COLLECT ${formatToken(action.amountRaw)} ${plans[0]!.tokenSymbol} from ${action.subscriber}`);
    console.log(`  reason: ${action.reason}`);
    for (const step of describeSdkFlow(plans[0]!, action)) {
      console.log(`  sdk: ${step.sdkMethod} — ${step.why}`);
    }
  } else {
    console.log(`${action.kind.toUpperCase()} ${action.subscriber}`);
    console.log(`  reason: ${action.reason}`);
  }
}
