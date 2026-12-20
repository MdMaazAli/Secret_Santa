# Secret Santa, Sorted

> **Event:** Winter Hacks (Bharat Builds Tour · Dec 17–20, 2026) · AWS Builder Center × WeMakeDevs  
> **Live App:** https://main.dmp9swqhtnen1.amplifyapp.com  
> **GitHub Repository:** https://github.com/MdMaazAli/Secret_Santa  
> **Demo Video (`< 3 min`):** _(Add YouTube Public/Unlisted link upon submission)_  
> **Team:** Sourabh Kumar (Leader) · Utsav Kumar · Ritesh Ranjan · MD Maaz Ali Haider

**Secret Santa, Sorted** is a multi-city Secret Santa exchange platform built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, and **AWS Amplify Gen 2** (**Amazon Cognito**, **AWS AppSync**, **Amazon DynamoDB**, and **AWS Lambda**).

Designed as a brushed-silver hardware desktop OS with dark obsidian OLED displays, it solves real coordination pain points in remote gift exchanges while enforcing strict cryptographic and database-level privacy boundaries:

1. **Zero-Peek Privacy:** Neither the group host nor any browser client can inspect another member's match, `MemberSecret` shipping address, private `WishlistItem` entries, or anonymous Q&A sender identity—enforced directly in AppSync authorization rules and IAM-backed Lambda resolvers.
2. **Member Write Hardening:** `Member` records are read-only on the client (`memberUserIds`). Profile updates, icebreakers, and wishlist count sync route through Cognito-verified `santa-engine` Lambda mutations so users cannot tamper with `role` or `isActive`.
3. **Zero-Leak 3-Tier Late Dropout Repair:** When someone drops out after names are drawn, `santa-engine` repairs the directed ring (`DIRECT_SPLICE` or `STATUS_AWARE_SWAP` prioritizing `PENDING` givers over `ORDERED` while guarding `SHIPPED`/`DELIVERED` gifts) and archives affected Q&A threads without resetting unrelated matches.
4. **Anonymous Sizing, Bluffs & Round Progression:** Dual viewer-scoped `QaMessage` threads support anonymous sizing/allergy questions (`Sizing & Basics`), hints, dares, and server-verified **2 Truths & 1 Lie** (`lieIndex` stripped from recipient rows). `getGroupPulse` exposes aggregate shipping progress without leaking givers, and `completeExchange` / `getExchangeReveal` unlocks the full ring once the host wraps up the round.
5. **Real-Time Mini-Game (`Santa Rush`):** Playable solo or `2–4` players synced over AWS AppSync `NONE` Data Source JS resolvers (`publishSantaRushEvent` / `onSantaRushEvent`) filtered per `groupId`—providing WebSocket multiplayer with **zero DynamoDB writes and zero Lambda invocations**.

---

## Architecture & AWS Cloud Design

### Runtime & Hosting
- **Frontend:** Next.js `16.5.3` (App Router + Turbopack), React `19.3.1`, TypeScript, Tailwind CSS `v4`.
- **CI/CD & Hosting (`amplify.yml`):** Automated Amplify Gen 2 pipeline executing `npx ampx pipeline-deploy` for backend resources and `next build` for SSR/client serving from `main`.
- **Auth (`amplify/auth/resource.ts`):** Amazon Cognito email sign-in and verification issuing immutable `sub` claims used across all GraphQL and Lambda ownership checks.

### Data Model & Security Boundaries (`amplify/data/resource.ts`)
Default authorization mode is `userPool`, paired with `allow.resource(santaEngine)` IAM access for Lambda.

| Model | Purpose | GSIs & Authorization Boundary |
| :--- | :--- | :--- |
| `Group` | Exchange room (`name`, `inviteCode`, `budgetInr`, `exchangeDate`, `hostUserId`, `memberUserIds`, `status`: `OPEN \| DRAWN \| COMPLETED`) | GSI `listGroupsByInviteCode`; read by `memberUserIds`, update/delete by `hostUserId`. |
| `Member` | Public room roster (`groupId`, `userId`, `role`, `displayName`, `city`, `householdTag`, `lastYearTargetMemberId`, `isActive`, `wishlistCount`, `icebreakersJson`) | GSI `listMembersByGroup`; client `read` only (`memberUserIds`). All writes go exclusively through `santa-engine` Lambda. |
| `MemberSecret` | Private address/PII (`email`, `pinCode`, `fullAddress`) | Read/update strictly by `userId`; matched Santa accesses masked/revealed address only through `getMyMatchDetails` Lambda. |
| `WishlistItem` | Gift ideas (`title`, `priceInr`, `note`, `url`) | Full CRUD strictly by `userId`; matched Santa reads read-only items via `getMyMatchDetails`. |
| `Exclusion` | Directed or mutual match constraints (`fromMemberId`, `toMemberId`, `isDirected`, `reason`) | Read by `memberUserIds`; create/delete by `hostUserId`. |
| `Assignment` | Secret match pair (`giverUserId`, `giverMemberId`, `receiverMemberId`, `giftStatus`, `revealedAt`, `reassignedNotice`) | GSI `listAssignmentsByGroup`; **Zero-Peek**: client `read` strictly by `giverUserId`, zero client writes. |
| `QaMessage` | Viewer-scoped anonymous Q&A (`viewerUserId`, `perspective`, `senderRole`, `kind`, `pairKey`, `metaJson`, `body`, `isRead`, `isArchived`) | GSI `listQaMessagesByGroup`; read/update (`isRead`) strictly by `viewerUserId`. No `authorUserId` field exists. |

### AWS Lambda Engine (`amplify/functions/santa-engine/`)
Configured with `timeoutSeconds: 30` and `resourceGroupName: 'data'` (`resource.ts`):
- **Mutations:** `createExchangeGroup`, `joinExchangeGroup`, `runDraw`, `resetDraw`, `repairDropout`, `updateGiftStatus`, `sendQaMessage`, `guessQaBluff`, `completeExchange`, `updateMyProfile`, `saveIcebreaker`, `syncMyWishlistCount`.
- **Queries:** `getMyMatchDetails`, `getGroupPulse`, `getExchangeReveal`.
- **Solver (`solver.ts`):** `buildCandidatePools` filters exclusions, `householdTag`, and `lastYearTargetMemberId`; `solveConstrainedDraw` checks feasibility with Kuhn bipartite matching before running randomized Minimum Remaining Values (MRV) backtracking avoiding 2-cycles when `activeIds.length >= 3`.

### Real-Time `Santa Rush` PubSub (`amplify/data/santaRushPub.js`, `santaRushSub.js`)
- `publishSantaRushEvent` and `onSantaRushEvent` run via custom `APPSYNC_JS` (`NONE_DS`) resolvers using `util.transform.toSubscriptionFilter({ groupId: { eq: ctx.args.groupId } })`.
- Clients simulate 60 FPS canvas physics from a shared deterministic seed (`lib/santa-rush.ts`) and exchange compact `4Hz` state packets cleanly over AppSync WebSockets without touching DynamoDB or Lambda.
- In Local Sandbox mode, browser `BroadcastChannel` (`santa-rush:<groupId>`) supports multi-tab racing on `localhost`.

---

## Interface & Frontend Engineering

- **Desktop OS Shell:** Fixed-height desktop layout (`lg:h-dvh lg:overflow-hidden`) with bounded internal scroll regions (`.cozy-scroll`), brushed aluminum chassis (`.os-window`, `.hw-metal-bar`, `.os-dock`), debossed inline SVG snowflake foil, and high-contrast obsidian `.oled-screen` glass displays.
- **Left Console Modes ([LeftCozyWindow.tsx](file:///e:/SANTA/components/desktop/LeftCozyWindow.tsx)):**
  - **`Xmas` (`merry_xmas.scr`):** Interactive pixel holiday screensaver with LED garland, themes, pixel snow, and live exchange countdown.
  - **`Lobby` / `Match` / `Reveal`:** Budget editor, invite modal trigger, `Draw Names`, `Open Match`, masked shipping reveal, gift tracker (`Not Yet -> Ordered -> Shipped -> Arrived`), `GROUP PULSE`, and host `REVEAL ALL`.
  - **`Play` (`santa_rush.rom`):** Solo Run (with toggleable CPU ghost pacers and local `BEST` tracking), `2–4P` Room Race lobby, keyboard/mouse/touch flight + gift drop physics, and synthesized Web Audio chiptune effects (`SFX ON` / `MUTED`).
- **Right File Window ([RightFilesWindow.tsx](file:///e:/SANTA/components/desktop/RightFilesWindow.tsx)):** Switches across `friends` (daily icebreakers + host dropout repair modal), `wishlist`, `rules` (off-limits exclusions), `chat` (`Ask Your Match` & `From Your Santa` with `Sizing & Basics` prompts, `Clue`, `2 Truths 1 Lie`, `Dare`, and Santa voices), and `aws-cloud` ([AwsArchitectureTab.tsx](file:///e:/SANTA/components/tabs/AwsArchitectureTab.tsx) interactive 5-flow trace simulator, node dropout visualizer, and live schema snippets).
- **Ambient Canvas Pipelines:** Cached HiDPI 6-point crystalline snow sprites ([AmbientCanvases.tsx](file:///e:/SANTA/components/layout/AmbientCanvases.tsx)), interactive lower-left pixel Santa sleigh stage ([SantaSleighStage.tsx](file:///e:/SANTA/components/desktop/SantaSleighStage.tsx)), and bottom-right blurred aurora ribbons ([CornerFestiveAmbience.tsx](file:///e:/SANTA/components/desktop/CornerFestiveAmbience.tsx)), honoring `prefers-reduced-motion`.

---

## Local Setup & Development

### Prerequisites
- **Node.js 20+** (verified on **Node v22.17.1** and **npm 11.18.0**)
- **Git**

```bash
git clone https://github.com/MdMaazAli/Secret_Santa.git
cd Secret_Santa
npm install
```

### Option A: Local Sandbox Mode (No AWS Account Required)
When `amplify_outputs.json` is absent from the root directory, the app runs locally backed by `lib/demo-data.ts`:

```bash
npm run dev
```

Open `http://localhost:3000`. Use the top-right account switcher to test all 6 sample participants, exclusions, dropout repair, icebreakers, Secret Chat, and `Santa Rush` (open two tabs to test local `BroadcastChannel` multiplayer).

### Option B: Connect to AWS Cloud

#### B1. Join a Shared Deployed Backend
Place the team's `amplify_outputs.json` (gitignored; do not commit) in the project root, run `npm run dev`, sign up at `http://localhost:3000/login`, and join via invite code (`SANTA-2026-XXXX`).

#### B2. Run Your Own Personal Cloud Sandbox (`npx ampx sandbox`)
1. Create an AWS IAM user with `AmplifyBackendDeployFullAccess` and CLI access keys.
2. Complete one-time region CDK bootstrap in AWS Amplify Console if prompted.
3. Configure credentials and start the backend sandbox:
   ```bash
   npx ampx configure profile
   npx ampx sandbox
   ```
4. Once `amplify_outputs.json` is generated, run `npm run dev` in a second terminal (`npx ampx sandbox delete` cleans up ephemeral resources afterward).

---

## Scripts & Verification

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server (`next dev --turbopack`) |
| `npm run build` | Build production bundle (`next build`) |
| `npm test` | Run Vitest unit tests (`solver.test.ts`, `game-prompts.test.ts`, `santa-rush.test.ts`) |
| `npm run lint` | Run ESLint across workspace (`eslint .`) |
| `npm run typecheck` | Run TypeScript check on frontend & shared code (`tsc --noEmit`) |
| `npx tsc -p amplify/tsconfig.json --noEmit` | Run TypeScript check on Amplify backend (`amplify/`) |

---

## Repository Structure

```text
├── amplify.yml
├── amplify/
│   ├── backend.ts
│   ├── auth/resource.ts
│   ├── data/
│   │   ├── resource.ts                 # DynamoDB models, 4 GSIs, IAM ops & PubSub schema
│   │   ├── santaRushPub.js             # NONE_DS APPSYNC_JS mutation passthrough
│   │   └── santaRushSub.js             # groupId subscription filter (setSubscriptionFilter)
│   └── functions/santa-engine/
│       ├── resource.ts                 # Lambda config (timeoutSeconds: 30, data stack)
│       ├── handler.ts                  # 15 IAM-authorized GraphQL operations
│       ├── solver.ts                   # Kuhn + MRV draw solver & 3-tier dropout repair
│       └── solver.test.ts
├── app/
│   ├── globals.css                     # Brushed silver chassis, obsidian OLED & SVG foil styles
│   ├── layout.tsx                      # Dynamic amplify_outputs loader & typography
│   ├── page.tsx
│   ├── providers.tsx                   # Client Amplify configuration wrapper
│   └── login/page.tsx                  # Cognito login, signup, verify & forgot password
├── components/
│   ├── OnboardingGate.tsx
│   ├── SecretSantaApp.tsx              # Dual-mode coordinator & AppSync observeQuery sync
│   ├── desktop/
│   │   ├── CornerFestiveAmbience.tsx   # Diffused bottom-right aurora canvas
│   │   ├── HolidayScreensaver.tsx      # merry_xmas.scr OLED display
│   │   ├── LeftCozyWindow.tsx          # Xmas / Match / Reveal / Play left hardware frame
│   │   ├── RightFilesWindow.tsx        # Friends / Wishlist / Rules / Chat / AWS Cloud frame
│   │   ├── SantaRushGame.tsx           # 45s rooftop mini-game (Solo + Room Race)
│   │   └── SantaSleighStage.tsx        # Lower-left interactive sleigh & gift-drop canvas
│   ├── hardware/
│   │   ├── HolidayLedGarland.tsx
│   │   └── PixelAvatar.tsx
│   ├── layout/
│   │   ├── AmbientCanvases.tsx         # Cached 6-point crystal snowfall, confetti & toasts
│   │   ├── Header.tsx
│   │   └── NavBars.tsx
│   ├── modals/AppModals.tsx
│   └── tabs/
│       ├── AwsArchitectureTab.tsx      # Interactive AWS execution & schema viewer
│       ├── QaTab.tsx
│       └── WishlistTab.tsx
└── lib/
    ├── amplify-client.ts
    ├── demo-data.ts                    # Local sandbox state, draw, pulse & reveal simulation
    ├── game-prompts.ts / .test.ts      # Icebreakers, Q&A presets, bluff & timestamp helpers
    ├── santa-rush.ts / .test.ts        # Seeded PRNG track generator & Web Audio SFX
    └── types.ts
```

---

## Development Guardrails & Build Notes

- **Avoid CloudFormation Circular Dependencies:** Keep `resourceGroupName: 'data'` on `santaEngine` in `amplify/functions/santa-engine/resource.ts`.
- **Keep `package-lock.json` Synced:** `amplify.yml` runs `npm ci --cache .npm --prefer-offline`; whenever `package.json` changes, commit the matching `package-lock.json`.
- **Dual TypeScript Configs:** `tsconfig.json` excludes `amplify/functions/**/handler.ts` to keep `$amplify/*` generated server imports isolated from Next.js builds. Run both `npm run typecheck` and `npx tsc -p amplify/tsconfig.json --noEmit`.
- **Zero-Peek Invariants:** Never grant client read/write access on `MemberSecret`, `WishlistItem`, cross-user `Assignment` rows, or `QaMessage` sender identities.
- **Next.js `AGENTS.md`:** Keep `AGENTS.md` committed cleanly (`next dev` verifies it at startup; avoid committing local-only `next-env.d.ts` `.next/dev/types` rewrites).

---

## Troubleshooting

- **`UnrecognizedClientException` during `npx ampx sandbox`:** Re-run `npx ampx configure profile` without double-pasting the masked secret key and confirm AWS account billing/verification is active.
- **Stuck in Local Sandbox despite `amplify_outputs.json`:** Ensure `amplify_outputs.json` sits in the project root, restart `npm run dev`, and hard-refresh `http://localhost:3000`.
- **Windows low `C:` temp/cache space during `npm install`:**
  ```powershell
  $env:TEMP="D:\Temp"; $env:TMP="D:\Temp"; $env:npm_config_cache="D:\npm-cache"
  npm install
  ```

---

## Attribution & AI Tools Disclosure

- **Open-Source Frameworks & Tooling:** Next.js, React, Tailwind CSS, AWS Amplify Gen 2, TypeScript, ESLint, Vitest.
- **AI Coding Assistance:** Built with assistance from **Google Antigravity (Gemini)** for architecture design, TypeScript implementation, UI engineering, debugging, documentation, and unit test generation.
