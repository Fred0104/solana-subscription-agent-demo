import type {
  AgentAction,
  AgentPolicy,
  Invoice,
  SubscriberAllowance,
  SubscriptionPlan,
} from './model.js';

export function planCollections(
  plans: SubscriptionPlan[],
  allowances: SubscriberAllowance[],
  invoices: Invoice[],
  policy: AgentPolicy,
): AgentAction[] {
  const plansById = new Map(plans.map((plan) => [plan.id, plan]));
  const allowancesBySubscriberPlan = new Map(
    allowances.map((allowance) => [`${allowance.subscriber}:${allowance.planId}`, allowance]),
  );

  const actions: AgentAction[] = [];
  let collections = 0;

  for (const invoice of invoices) {
    const plan = plansById.get(invoice.planId);
    if (!plan) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'invoice references an unknown plan',
      });
      continue;
    }

    if (invoice.paidAt !== undefined) {
      actions.push({
        kind: 'skip',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'invoice is already paid',
      });
      continue;
    }

    if (policy.now < invoice.dueAt) {
      actions.push({
        kind: 'skip',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'invoice is not due yet',
      });
      continue;
    }

    if (policy.now > invoice.dueAt + plan.gracePeriodSeconds) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'invoice is past grace period; ask subscriber before pulling funds',
      });
      continue;
    }

    const allowance = allowancesBySubscriberPlan.get(`${invoice.subscriber}:${invoice.planId}`);
    if (!allowance || !allowance.active) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'subscriber has no active recurring allowance for this plan',
      });
      continue;
    }

    if (allowance.delegatedToMerchant !== plan.merchant) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'allowance is delegated to a different merchant authority',
      });
      continue;
    }

    if (
      allowance.expiresAt !== undefined &&
      allowance.expiresAt - policy.now < policy.minSecondsBeforeAllowanceExpiry
    ) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'allowance is too close to expiry for safe automated collection',
      });
      continue;
    }

    const remaining = allowance.maxAmountPerPeriodRaw - allowance.spentThisPeriodRaw;
    if (remaining < invoice.amountRaw) {
      actions.push({
        kind: 'alert',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'recurring allowance remaining balance is below invoice amount',
      });
      continue;
    }

    if (collections >= policy.maxCollectionsPerRun) {
      actions.push({
        kind: 'skip',
        planId: invoice.planId,
        subscriber: invoice.subscriber,
        reason: 'batch safety cap reached',
      });
      continue;
    }

    actions.push({
      kind: 'collect',
      planId: invoice.planId,
      subscriber: invoice.subscriber,
      amountRaw: invoice.amountRaw,
      reason: 'invoice is due and recurring allowance can cover it',
      sdkIntent: 'transferSubscription',
    });
    collections += 1;
  }

  return actions;
}
