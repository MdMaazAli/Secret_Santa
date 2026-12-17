# Secret Santa, Sorted

> **Winter Hacks (Bharat Builds Tour · Dec 17–20, 2026)**  
> **Live App:** _(Add AWS Amplify Hosting HTTPS URL after deploy)_  
> **Demo Video (`<3 min`):** _(Add YouTube Public/Unlisted link before submission)_

A multi-city Secret Santa gift exchange web app built with **Next.js 16**, **AWS Amplify Gen 2**, **Amazon Cognito**, **AWS AppSync + DynamoDB**, and **AWS Lambda (`santa-engine`)**.

Core guarantees:
1. **Zero-Peek Privacy:** Not even the group host can see anyone else's assigned recipient, private wishlist, shipping address, or anonymous Q&A sender identity—neither in the UI nor in browser GraphQL payloads.
2. **Zero-Leak Late Dropout Repair:** When a participant drops out after the draw, `santa-engine` Lambda repairs the directed cycle (`A -> B -> C` becomes `A -> C`, or performs a status-aware swap preferring `PENDING` givers over `ORDERED`/`SHIPPED`) without resetting unrelated matches.

---

## Teammate Quick Start (Clone & Run on Your PC)

### Prerequisites
- **Node.js 20+** (built and tested with **Node v22.17.1** and **npm 11.18.0**)
- **Git**

```bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install
```

Choose **one** of the two modes below depending on whether you want to preview the UI locally or connect to AWS:

---

### Option A: Local UI Sandbox (Fastest — No AWS Account Needed)

If `amplify_outputs.json` is not present in the project root, the app runs locally in **Interactive Sandbox Mode**:

```bash
npm run dev
```

Open `http://localhost:3000`. You can switch between the 6 demo participants from the **Account** menu in the top bar to test draws, exclusions, dropout repair, wishlists, and Secret Chat locally.

---

### Option B: Connect to AWS Cloud (`Cognito` + `AppSync` + `DynamoDB` + `Lambda`)

`amplify_outputs.json` is gitignored so each environment stays clean. Pick **Option B1** if you want to test together in the **same** friend room across different PCs, or **Option B2** to spin up your own isolated AWS backend.

#### Option B1: Join a Teammate's Deployed Backend (Shared Group Testing)
1. Ask the teammate running the AWS backend to send you their generated `amplify_outputs.json` privately (do **not** commit it to git).
2. Place `amplify_outputs.json` in the project root (`./amplify_outputs.json`).
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000/login`, sign up with your email + verification code, and paste their `SANTA-2026-XXXX` invite code on **Join With Code**.

#### Option B2: Deploy Your Own Isolated AWS Sandbox (`npx ampx sandbox`)
1. **IAM User & Keys:**
   - Sign in to your AWS Console, open **IAM → Users → Create user** (e.g. `amplify-dev`).
   - Attach the AWS managed policy **`AmplifyBackendDeployFullAccess`**.
   - Open the user → **Security credentials → Create access key** (select **Command Line Interface (CLI)**) and save your Access Key ID and Secret Access Key.
2. **One-Time Account/Region Setup (CDK Bootstrap):**
   - In AWS Console, choose your region (e.g. `ap-south-1`), search for **AWS Amplify**, click **Create new app**, and if prompted with **First-time account setup required**, click **Initialize setup now** (wait 2–5 minutes until `CDKToolkit Stack deployed successfully`).
3. **Configure AWS Credentials Locally:**
   ```bash
   npx ampx configure profile
   ```
   - Answer `y` for existing IAM credentials, paste your Access Key ID, paste your Secret Access Key **once** (the prompt hides characters while typing), and enter your AWS region (for example `ap-south-1`).
4. **Start the Amplify Cloud Sandbox (Terminal 1):**
   ```bash
   npx ampx sandbox
   ```
   Wait until `Deployment complete` finishes and `amplify_outputs.json` is created in the project root. Keep this terminal open while developing backend changes.
5. **Start Next.js (Terminal 2):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`, click **Sign In / Sign Up** (`/login`), verify your email code, and create or join an exchange group.

> **Note:** When you are completely done working and want to tear down your personal ephemeral AWS sandbox resources, run `npx ampx sandbox delete` in Terminal 1.

---

## Scripts & Verification Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server (`next dev --turbopack`) |
| `npm run build` | Build Next.js production bundle (`next build`) |
| `npm test` | Run Vitest unit tests (`amplify/functions/santa-engine/solver.test.ts`) |
| `npm run lint` | Run ESLint (`eslint .`) |
| `npm run typecheck` | Run TypeScript check on frontend & shared code (`tsc --noEmit`) |
| `npx tsc -p amplify/tsconfig.json --noEmit` | Run TypeScript check on Amplify backend (`amplify/`) |

---

## Common Troubleshooting

- **`UnrecognizedClientException: The security token included in the request is invalid`:** Re-run `npx ampx configure profile` and make sure the masked Secret Access Key was pasted only once without trailing spaces, and that your AWS billing/payment verification has finished activating.
- **App still opens in Local Sandbox after `ampx sandbox` finishes:** Verify `amplify_outputs.json` exists in the project root, then restart `npm run dev` and hard-refresh `http://localhost:3000`.
- **Running `npm` on a Windows PC with low `C:` drive space:** Redirect temp/npm cache to another drive before running `npm install`:
  ```powershell
  $env:TEMP="D:\Temp"; $env:TMP="D:\Temp"; $env:npm_config_cache="D:\npm-cache"
  npm install
  ```

---

## Architecture & Project Reference (For Teammates & AI Agents)

Use this section as direct context when asking an AI coding assistant to modify, style, or extend the app.

### Stack & Runtime Modes
- **Frontend:** Next.js `16.5.3` (App Router + Turbopack), React `19.3.1`, Tailwind CSS `v4` (`@tailwindcss/postcss`), TypeScript.
- **Backend (`amplify/`):** AWS Amplify Gen 2 (`@aws-amplify/backend`), Amazon Cognito (email sign-in, immutable `sub` claim), AWS AppSync + DynamoDB, AWS Lambda (`santa-engine`).
- **Tests:** Vitest (`vitest.config.mts`) covering `amplify/functions/santa-engine/solver.test.ts`.
- **Dual Mode Boot (`app/layout.tsx` -> `app/providers.tsx` -> `components/SecretSantaApp.tsx`):**
  - `app/layout.tsx` (`force-dynamic`) checks server-side for `./amplify_outputs.json` and passes `initialOutputs` into `Providers`.
  - When `amplify_outputs.json` is missing (or user clicks `TRY LOCAL SANDBOX` while signed out), `SecretSantaApp` runs in **Local Sandbox Mode** powered by `lib/demo-data.ts` (6 sample friends, no AWS calls).
  - When `amplify_outputs.json` exists and the user is signed in via `/login`, `SecretSantaApp` uses AWS Cognito + AppSync `observeQuery` + explicit query refresh (`refreshLiveGroupData`).

### Backend Data Model (`amplify/data/resource.ts`)

Default auth mode is `userPool`, plus `allow.resource(santaEngine)` IAM access for Lambda. Every owner rule binds `.identityClaim('sub')`:

| Model | Purpose | Authorization & Privacy Boundary |
| :--- | :--- | :--- |
| `Group` | Exchange room (`name`, `inviteCode` GSI `listGroupsByInviteCode`, `budgetInr`, `exchangeDate`, `hostUserId`, `memberUserIds`, `status`: `OPEN \| DRAWN \| COMPLETED`) | Read by `memberUserIds`; update/delete by `hostUserId`. |
| `Member` | Participant profile (`groupId`, `userId`, `hostUserId`, `memberUserIds`, `displayName`, `city`, `householdTag`, `lastYearTargetMemberId`, `role`: `HOST \| MEMBER`, `isActive`, `wishlistCount`) | Read by `memberUserIds`; update by `userId` or `hostUserId`. |
| `MemberSecret` | Private address/PII (`groupId`, `memberId`, `userId`, `email`, `pinCode`, `fullAddress`) | Read/update **only** by `userId` (matched Santa reads via Lambda `getMyMatchDetails`). |
| `WishlistItem` | Gift ideas (`groupId`, `memberId`, `userId`, `title`, `priceInr`, `note`, `url`) | Full CRUD **only** by `userId` (matched Santa reads via Lambda `getMyMatchDetails`). |
| `Exclusion` | Match constraints (`groupId`, `fromMemberId`, `toMemberId`, `isDirected`, `reason`, `hostUserId`, `memberUserIds`) | Read by `memberUserIds`; create/delete by `hostUserId`. |
| `Assignment` | Secret match row (`groupId`, `giverUserId`, `giverMemberId`, `receiverMemberId`, `giftStatus`, `revealedAt`, `reassignedNotice`, `updatedAtLabel`) | **Zero-Peek:** Read **only** by `giverUserId`; client has zero write access (written only via Lambda IAM). |
| `QaMessage` | Viewer-scoped Q&A copy (`groupId`, `viewerUserId`, `perspective`: `TO_RECIPIENT \| FROM_SANTA`, `senderRole`: `ME \| SANTA \| RECIPIENT`, `body`, `isRead`, `isArchived`) | **Zero-Peek:** Read/update (`isRead`) **only** by `viewerUserId`. No `authorUserId` or `giverUserId` field exists. |

#### Lambda-Backed Operations (`amplify/functions/santa-engine/handler.ts`)
- **Mutations (`allow.authenticated()`):** `createExchangeGroup`, `joinExchangeGroup`, `runDraw`, `resetDraw`, `repairDropout`, `updateGiftStatus`, `sendQaMessage`
- **Query (`allow.authenticated()`):** `getMyMatchDetails`
- Note: AppSync `@function` invocations pass the field name on `event.fieldName` (checked via `event.fieldName ?? event.info?.fieldName ?? ''`).

### Draw Solver & Dropout Repair (`amplify/functions/santa-engine/solver.ts`)
- `buildCandidatePools`: Removes self-assignments, undirected (`!isDirected`) and directed (`isDirected`) `Exclusion` pairs, matching `householdTag` (case-insensitive trimmed), and `lastYearTargetMemberId`.
- `solveConstrainedDraw`: Validates feasibility with Kuhn's bipartite matching (`hasPerfectBipartiteMatching`), then runs randomized Minimum Remaining Values (MRV) backtracking (`MAX_STEPS = 100_000`), preferring solutions with no 2-cycles (`A <-> B`) when `activeIds.length >= 3` before falling back to allowing 2-cycles.
- `repairDropoutChain` (when `droppedMemberId` exits `A -> dropped -> C`):
  - **Guard:** Throws `DROPOUT_GIFT_ALREADY_SHIPPED` if incoming gift status is `SHIPPED` or `DELIVERED` unless `force: true` is confirmed.
  - **Tier 1 (`DIRECT_SPLICE`):** Directly rewires `A -> C` if allowed (1 giver touched).
  - **Tier 2 (`STATUS_AWARE_SWAP`):** Swaps with one active giver `X -> D` where `A -> D` and `X -> C` satisfy constraints, sorting candidates by `STATUS_PRIORITY` (`PENDING` < `ORDERED` < `SHIPPED` < `DELIVERED`) and skipping `SHIPPED`/`DELIVERED` unless `force: true`.
  - **Tier 3:** Throws `REPAIR_REQUIRES_REDRAW` if no single swap satisfies exclusions.
  - `handler.ts` (`repairDropout`) also marks affected givers' `TO_RECIPIENT` Q&A messages and the dropped user's Q&A messages `isArchived: true` so stale chat never leaks old pairings.

### UI & Layout Conventions (`components/` & `app/globals.css`)
- **Theme:** Cozy matte dark two-window desktop layout (`#0D0F10` desk, `.os-window`, `.cozy-player-frame` warm gold border `#F2CC6B`, `.hw-key` / `.hw-key-berry` `#E36B74` / `.hw-key-pine` `#4ADE80`, frosted `.os-dock`, thin `.cozy-scroll` inner scrollbars).
- **Viewport Behavior:** Desktop outer layout is fixed-height (`lg:h-dvh lg:overflow-hidden`) with scrolling kept inside the left/right windows via `.cozy-scroll`.
- **Workspace Tabs (`TabId` in `lib/types.ts`):** `lobby` (`Friends`), `wishlist` (`Wishlist`), `match` (`Rules`), `qa` (`Chat`), `aws` (`Cloud`).
- **Copy Style:** Use normal, clear, human labels (`Draw Names`, `Open Match`, `Secret Chat`, `Friends`, `Rules`)—avoid technical or AI-sounding labels in user-facing UI.

### Repository File Map
- `app/layout.tsx`, `app/providers.tsx`, `app/globals.css`, `app/page.tsx`, `app/login/page.tsx` — Root layout, Google Fonts (`Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`), Amplify client config, Cognito login/signup/confirm UI.
- `components/SecretSantaApp.tsx` — Main coordinator: Cognito session, `observeQuery` real-time subscriptions (each with `error` handlers + `refreshLiveGroupData` fallback), local sandbox state, modals & dock.
- `components/OnboardingGate.tsx` — Create Group / Join With Code flow (`setup_group.app`).
- `components/desktop/LeftCozyWindow.tsx` — Group status, host `Draw Names` / budget edit / reset, personal `Open Match` reveal, masked/unmasked shipping address toggle, and gift progress tracker.
- `components/desktop/RightFilesWindow.tsx` — Right-hand file browser switching across Friends (with host late-dropout repair modal), Wishlist (`WishlistTab`), Off-Limits Rules, Secret Chat (`QaTab`), and AWS Architecture (`AwsArchitectureTab`).
- `components/modals/AppModals.tsx` — Wishlist item modal, invite code modal, profile/address settings modal, reset/sign-out confirmation modal.
- `components/layout/Header.tsx`, `components/layout/NavBars.tsx` (`FloatingDock`), `components/layout/AmbientCanvases.tsx` (snow, confetti, toast), `components/hardware/PixelAvatar.tsx`.
- `lib/types.ts`, `lib/amplify-client.ts` (`getAmplifyClient`, `getAmplifyErrorMessage`), `lib/demo-data.ts`.
- `amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/data/resource.ts`, `amplify/functions/santa-engine/{resource,handler,solver,solver.test}.ts`, `amplify.yml`.

### Agent Guardrails & Build Gotchas
- **Keep `resourceGroupName: 'data'`** on `santaEngine` in `amplify/functions/santa-engine/resource.ts` — removing it introduces a CloudFormation circular dependency between `data` and `santaEngine`.
- **Two TypeScript configs exist:** `tsconfig.json` excludes `amplify/functions/**/handler.ts` (so Next.js builds stay isolated from Lambda `$amplify/*` imports). Run **both** `npm run typecheck` and `npx tsc -p amplify/tsconfig.json --noEmit`.
- **Preserve Zero-Peek rules:** Never grant host or group read permissions to `Assignment`, `MemberSecret`, or `WishlistItem`, and never store sender identity fields on `QaMessage`.
- **Keep `AGENTS.md` intact:** `next dev` generates and verifies Next.js 16 guidance inside `AGENTS.md`; leave it committed cleanly.

---

## Attribution & AI Tools Disclosure
- **AI Coding Tools Used:** Google Antigravity (Gemini) for architecture review, TypeScript implementation, debugging, documentation, and unit test generation.
- **Open-Source Frameworks:** Next.js, React, Tailwind CSS, AWS Amplify Gen 2, Vitest.
