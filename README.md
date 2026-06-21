# Solana Subscription Allowance Agent Demo

A runnable TypeScript demo for the Superteam bounty **"Technical Demo: Solana Native Subscriptions & Allowances Code Sample"**.

The demo shows how an automated agent can decide when it is safe to collect a subscription payment using the Solana `subscriptions` program model:

- a merchant publishes a subscription plan;
- a subscriber accepts the plan and grants a recurring allowance;
- an agent checks due invoices, allowance balance, expiry, merchant authority, and batch safety limits;
- only safe invoices become `transferSubscription` collection intents;
- unsafe invoices become human-readable alerts instead of blind pulls.

This repository is intentionally side-effect-free: it does **not** require a wallet, private key, RPC endpoint, or token funds to run. The SDK mapping in `src/sdk-flow.ts` shows where a production implementation would call the official `@solana/subscriptions` client.

## Why this is useful

Subscription and allowance primitives are most valuable when automated systems can act on them safely. A payment agent should not just "pull whenever due". It should also check:

- whether the invoice is actually due;
- whether the recurring allowance can still cover this period;
- whether the allowance delegates to the expected merchant;
- whether the allowance is too close to expiry for safe retries;
- whether a batch run should stop after a configured collection cap;
- when a human should be asked before funds are pulled.

That makes the primitive easier to use for AI agents, SaaS billing, creator subscriptions, paid APIs, and usage-based services on Solana.

## Run it

```bash
npm install
npm run demo
npm test
npm run build
```

Expected demo output:

```text
Solana subscriptions allowance-agent demo
================================================
COLLECT 25 USDC from SubscriberGood111111111111111111111111111
  reason: invoice is due and recurring allowance can cover it
  sdk: createPlan — ...
  sdk: subscribe — ...
  sdk: transferSubscription — ...
ALERT SubscriberNeedsTopup11111111111111111111
  reason: recurring allowance remaining balance is below invoice amount
```

## How it maps to Solana Subscriptions & Allowances

Official program: <https://github.com/solana-foundation/subscriptions>

The official TypeScript client exposes methods such as:

- `createPlan`
- `subscribe`
- `transferSubscription`
- `cancelSubscription`
- `resumeSubscription`
- `getPlansForOwner`
- `getDelegationsForWallet`

This demo maps its safe collection action to that flow:

```ts
const actions = planCollections(plans, allowances, invoices, policy);

for (const action of actions) {
  if (action.kind === 'collect') {
    // Production adapter boundary:
    // await subscriptionsClient.transferSubscription(...)
  }
}
```

See `src/sdk-flow.ts` for an explicit SDK call sequence descriptor.

## Files

| File | Purpose |
| --- | --- |
| `src/model.ts` | Domain types for plans, invoices, recurring allowances, and agent actions. |
| `src/planner.ts` | The policy engine that decides collect / skip / alert. |
| `src/sdk-flow.ts` | Side-effect-free mapping from demo actions to official SDK calls. |
| `src/demo.ts` | Runnable scenario with one safe subscriber and one under-funded allowance. |
| `test/planner.test.ts` | Unit tests for due invoices, insufficient allowance, wrong merchant, not-yet-due invoices, and batch caps. |

## Production extension ideas

1. Replace the side-effect-free `describeSdkFlow` adapter with the real `SubscriptionsClient`.
2. Store invoice state in Postgres or an indexer-backed queue.
3. Use webhook or cron triggers to run `planCollections` at the start of each billing window.
4. Send `alert` actions to email/Discord/Telegram instead of attempting a transfer.
5. Add a dry-run mode for merchants to preview the next billing batch before signing.

## Safety

This demo does not include private keys, seed phrases, RPC credentials, or wallet signing. It is designed as a code sample for understanding and extending Solana subscription allowance workflows.
