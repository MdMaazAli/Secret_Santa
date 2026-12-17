# Secret Santa, Sorted

> **Winter Hacks (Bharat Builds Tour · Dec 17–20, 2026)**  
> **Live App:** _(Add AWS Amplify Hosting HTTPS URL after deploy)_  
> **Demo Video (`<3 min`):** _(Add YouTube Public/Unlisted link before submission)_

A multi-city Secret Santa gift exchange web application built on **AWS Amplify Gen 2**, **Amazon Cognito**, **AWS AppSync + DynamoDB**, and **AWS Lambda**, designed around two hard guarantees:

1. **Zero-Peek Privacy:** Not even the group host can view anyone else's match, private wishlist items, shipping address, or anonymous Q&A sender identity—neither in the UI nor in browser Network payloads.
2. **Zero-Leak Late Dropout Repair:** When a participant exits after the draw, `santa-engine` Lambda repairs the directed graph surgically (`A → B → C` becomes `A → C`, or performs a single status-aware swap preferring `PENDING` givers over `ORDERED`/`SHIPPED`) without resetting unrelated matches or leaking assignments.

---

## Architecture & AWS Services

| Service | Role |
| :--- | :--- |
| **AWS Amplify Hosting** | CI/CD build & HTTPS hosting (`amplify.yml` runs `ampx pipeline-deploy` + `next build`) |
| **Amazon Cognito** | Email/password authentication and immutable JWT `sub` identity |
| **AWS AppSync + DynamoDB** | GraphQL API, `observeQuery` real-time subscriptions, and `.identityClaim('sub')` row-level authorization |
| **AWS Lambda (`santa-engine`)** | Constrained graph draw (bipartite feasibility check + MRV backtracking), 4-tier dropout repair, private match/wishlist lookup, and identity-free Q&A relay |

### Zero-Peek Privacy Boundary
- `Assignment`: `allow.ownerDefinedIn('giverUserId').identityClaim('sub').to(['read'])` — readable **only** by the giver; writable **only** by `santa-engine` Lambda.
- `MemberSecret` & `WishlistItem`: Readable directly **only** by the owner; fetched for a matched recipient **only** via `getMyMatchDetails` Lambda after verifying `Assignment.giverUserId === caller.sub`.
- `QaMessage`: Stored as viewer-scoped copies (`viewerUserId`) with zero `authorUserId` or `giverUserId` fields exposed.

---

## Local Development

```bash
npm install
npm test        # Runs Vitest unit tests on solver.ts (MRV draw + 4-tier dropout repair)
npm run dev     # Starts Next.js (auto-boots in Interactive Sandbox until amplify_outputs.json exists)
```

To connect a live ephemeral AWS backend (`Cognito`, `AppSync`, `DynamoDB`, `Lambda`):

```bash
npx ampx configure profile
npx ampx sandbox
```

---

## Attribution & AI Tools Disclosure
- **AI Coding Tools Used:** Google Antigravity (Gemini) for architecture review, TypeScript implementation, and unit test generation.
- **Open-Source Frameworks:** Next.js, React, Tailwind CSS, AWS Amplify Gen 2, Vitest.
