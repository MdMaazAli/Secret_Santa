'use client';

import React, { useEffect, useState } from 'react';
import type { GroupView, MemberView } from '@/lib/types';

interface AwsArchitectureTabProps {
  isDemoMode?: boolean;
  group?: GroupView | null;
  currentMember?: MemberView | null;
  activeCount?: number;
}

type SimFlowId = 'draw' | 'zero_peek' | 'dropout' | 'bluff' | 'pulse_reveal';
type SnippetId = 'assignment' | 'member_lock' | 'qa';

interface SimFlow {
  id: SimFlowId;
  label: string;
  operation: string;
  gsiUsed: string;
  steps: string[];
  payloadPreview: string;
  securityNote: string;
}

const SIM_FLOWS: SimFlow[] = [
  {
    id: 'draw',
    label: 'runDraw',
    operation: 'Mutation · runDraw(groupId)',
    gsiUsed: 'listMembersByGroup + listAssignmentsByGroup',
    steps: [
      '1. Cognito JWT verified -> callerSub matched against Group.hostUserId.',
      '2. santa-engine Lambda loads active members & exclusions via groupId GSI.',
      '3. solver.ts runs Kuhn bipartite feasibility + MRV backtracking (no 2-cycles).',
      '4. Lambda writes Assignment rows via IAM (client has zero write access).',
    ],
    payloadPreview: `{
  "data": {
    "runDraw": {
      "ok": true,
      "assignedCount": 6,
      "strategy": "MRV_BACKTRACKING",
      "message": "Draw completed inside isolated Lambda."
    }
  }
}`,
    securityNote: 'Host receives only assignedCount—zero receiverMemberId values leave Lambda.',
  },
  {
    id: 'zero_peek',
    label: 'Zero-Peek Lock',
    operation: 'Query · getMyMatchDetails(groupId)',
    gsiUsed: 'listAssignmentsByGroup (filtered by giverUserId = callerSub)',
    steps: [
      '1. AppSync enforces allow.ownerDefinedIn("giverUserId").identityClaim("sub").',
      '2. Even if the host queries Assignment.list directly, DynamoDB returns ONLY their own 1 row.',
      '3. Matched Santa calls getMyMatchDetails Lambda -> fetches MemberSecret & WishlistItem via IAM.',
      '4. Full address stays masked in UI until Santa clicks Show.',
    ],
    payloadPreview: `// Direct GraphQL Assignment.list() as Host:
"items": [ { "giverUserId": "sub-host", "receiverMemberId": "m-priya" } ] // 1 row only!

// getMyMatchDetails() Lambda response:
{ "ok": true, "displayName": "Priya Nair", "maskedAddress": "••• •••••••, Bengaluru 560038" }`,
    securityNote: 'MemberSecret & WishlistItem are owner-locked; only Lambda IAM shares them with your matched Santa.',
  },
  {
    id: 'dropout',
    label: 'repairDropout',
    operation: 'Mutation · repairDropout(groupId, droppedMemberId)',
    gsiUsed: 'listMembersByGroup + listAssignmentsByGroup + listQaMessagesByGroup',
    steps: [
      '1. Guard checks incoming giftStatus: blocks auto-swap if SHIPPED/DELIVERED unless force=true.',
      '2. Tier 1 tries DIRECT_SPLICE (A -> dropped -> C becomes A -> C).',
      '3. Tier 2 falls back to STATUS_AWARE_SWAP (prefers PENDING givers over ORDERED).',
      '4. Affected Q&A messages archived (isArchived=true) in parallel via Promise.all.',
    ],
    payloadPreview: `{
  "data": {
    "repairDropout": {
      "ok": true,
      "affectedCount": 1,
      "strategy": "DIRECT_SPLICE",
      "message": "Repaired cleanly (1 giver updated, zero leaks)."
    }
  }
}`,
    securityNote: 'Unrelated friends keep their existing gifts and matches untouched.',
  },
  {
    id: 'bluff',
    label: '2 Truths & 1 Lie',
    operation: 'sendQaMessage(BLUFF) -> guessQaBluff(messageId, idx)',
    gsiUsed: 'listQaMessagesByGroup (filtered by pairKey)',
    steps: [
      '1. sendQaMessage creates 2 viewer-scoped QaMessage rows in parallel (no authorUserId).',
      '2. Sender copy stores { options, lieIndex }; recipient copy strips lieIndex.',
      '3. Recipient taps option -> guessQaBluff Lambda reads sender sibling copy via IAM.',
      '4. Lambda verifies guessedIndex === lieIndex and reveals result on both copies.',
    ],
    payloadPreview: `// Recipient QaMessage metaJson BEFORE guess:
{ "options": ["I speak 3 languages", "I hate coffee", "I was born in Dec"] }

// guessQaBluff() Lambda response AFTER guess:
{ "ok": true, "guessedIndex": 1, "lieIndex": 1, "wasCorrect": true }`,
    securityNote: 'Inspecting browser Network/GraphQL payloads cannot spoil the bluff answer.',
  },
  {
    id: 'pulse_reveal',
    label: 'Pulse & Reveal',
    operation: 'getGroupPulse -> completeExchange -> getExchangeReveal',
    gsiUsed: 'listMembersByGroup + listAssignmentsByGroup',
    steps: [
      '1. While DRAWN, getGroupPulse returns aggregate gift counts + only your incoming giftStatus.',
      '2. getExchangeReveal rejects with 403 FORBIDDEN until Group.status === "COMPLETED".',
      '3. Host triggers completeExchange -> flips Group.status to COMPLETED.',
      '4. getExchangeReveal unlocks the full A -> B -> C -> A chain for all group members.',
    ],
    payloadPreview: `// getGroupPulse (while DRAWN):
{ "totalCount": 6, "pendingCount": 2, "orderedCount": 2, "shippedCount": 2, "incomingGiftStatus": "SHIPPED" }

// getExchangeReveal (after completeExchange):
{ "ok": true, "pairs": [ { "giverName": "Aarav", "receiverName": "Priya", "giftStatus": "SHIPPED" } ] }`,
    securityNote: 'Reveal chain is strictly gated on COMPLETED state inside santa-engine Lambda.',
  },
];

const SCHEMA_SNIPPETS: Record<SnippetId, { label: string; title: string; code: string }> = {
  assignment: {
    label: 'Assignment Lock',
    title: 'Assignment (Zero-Peek + groupId GSI)',
    code: `Assignment: a.model({
  groupId: a.id().required(),
  giverUserId: a.string().required(),
  receiverMemberId: a.id().required(),
  giftStatus: a.enum(['PENDING', 'ORDERED', 'SHIPPED', 'DELIVERED']),
})
.secondaryIndexes((index) => [index('groupId').queryField('listAssignmentsByGroup')])
.authorization((allow) => [
  // Only the buyer can read their own row; zero client writes.
  allow.ownerDefinedIn('giverUserId').identityClaim('sub').to(['read']),
])`,
  },
  member_lock: {
    label: 'Member Hardening',
    title: 'Member (Lambda-Only Writes)',
    code: `Member: a.model({
  groupId: a.id().required(),
  userId: a.string().required(),
  role: a.enum(['HOST', 'MEMBER']),
  icebreakersJson: a.string(),
})
.secondaryIndexes((index) => [index('groupId').queryField('listMembersByGroup')])
.authorization((allow) => [
  // Profile, icebreakers & wishlistCount route via santa-engine Lambda only.
  allow.ownersDefinedIn('memberUserIds').identityClaim('sub').to(['read']),
])`,
  },
  qa: {
    label: 'QaMessage Isolation',
    title: 'QaMessage (No Sender Identity)',
    code: `QaMessage: a.model({
  groupId: a.id().required(),
  viewerUserId: a.string().required(),
  perspective: a.enum(['TO_RECIPIENT', 'FROM_SANTA']),
  kind: a.enum(['TEXT', 'BLUFF', 'DARE', 'CLUE']),
  pairKey: a.string(),
  metaJson: a.string(),
})
.secondaryIndexes((index) => [index('groupId').queryField('listQaMessagesByGroup')])
.authorization((allow) => [
  allow.ownerDefinedIn('viewerUserId').identityClaim('sub').to(['read', 'update']),
])`,
  },
};

export function AwsArchitectureTab({
  isDemoMode = true,
  group,
  currentMember,
  activeCount = 6,
}: AwsArchitectureTabProps) {
  const [selectedFlowId, setSelectedFlowId] = useState<SimFlowId>('draw');
  const [simulatedDrop, setSimulatedDrop] = useState(false);
  const [snippetId, setSnippetId] = useState<SnippetId>('assignment');
  const [traceStep, setTraceStep] = useState<number>(4);
  const [tracing, setTracing] = useState(false);

  const activeFlow = SIM_FLOWS.find((f) => f.id === selectedFlowId) ?? SIM_FLOWS[0];
  const activeSnippet = SCHEMA_SNIPPETS[snippetId];

  useEffect(() => {
    if (!tracing) return;
    if (traceStep >= activeFlow.steps.length) {
      const doneTimer = setTimeout(() => setTracing(false), 150);
      return () => clearTimeout(doneTimer);
    }
    const timer = setTimeout(() => {
      setTraceStep((s) => s + 1);
    }, 320);
    return () => clearTimeout(timer);
  }, [tracing, traceStep, activeFlow.steps.length]);

  const runFlowSimulation = (id: SimFlowId) => {
    setSelectedFlowId(id);
    setTraceStep(1);
    setTracing(true);
  };

  return (
    <div className="space-y-4">
      {/* Runtime Mode Banner (Honest Live AWS vs Local Sandbox Simulator) */}
      <div className="rounded-2xl border border-rim bg-panel px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              isDemoMode ? 'led-amber' : 'led-green'
            }`}
          />
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold text-cream">
              {isDemoMode
                ? 'AWS AMPLIFY GEN 2 SIMULATOR (LOCAL SANDBOX MODE)'
                : 'LIVE AWS AMPLIFY GEN 2 CONNECTED'}
            </p>
            <p className="text-[11px] text-muted truncate">
              {isDemoMode
                ? 'Running identical solver & Zero-Peek rules locally; click any AWS flow below to inspect live Cloud execution.'
                : `Room ${group?.inviteCode ?? '—'} · ${activeCount} members · Identity ${currentMember?.role ?? 'MEMBER'} verified via Cognito sub`}
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-screen border border-rim font-mono text-[10px] text-pineGlow shrink-0">
          ampx + Cognito + AppSync + DynamoDB + Lambda
        </span>
      </div>

      {/* 4-Service AWS Architecture Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            tag: 'Amplify Gen 2',
            title: 'Hosting & CI/CD',
            desc: 'amplify/backend.ts + amplify.yml run ampx pipeline-deploy and serve Next.js 16 over HTTPS.',
          },
          {
            tag: 'Amazon Cognito',
            title: 'Auth & sub Claims',
            desc: 'Email verification login issuing immutable sub claims used by every row lock.',
          },
          {
            tag: 'AWS Lambda',
            title: 'santa-engine (30s)',
            desc: '12 IAM operations: MRV draw, dropout splice, match fetch, Q&A bluff check, pulse & reveal.',
          },
          {
            tag: 'AppSync + DynamoDB',
            title: 'GSIs & Row Locks',
            desc: '4 GSIs (inviteCode + groupId) + observeQuery real-time sync with Zero-Peek owner locks.',
          },
        ].map((card) => (
          <div key={card.tag} className="rounded-xl border border-rim bg-panel p-3.5 space-y-1.5">
            <span className="inline-block px-2 py-0.5 rounded bg-pine/15 border border-pine/40 font-mono text-[10px] text-pineGlow">
              {card.tag}
            </span>
            <h3 className="font-display text-sm font-semibold text-cream">{card.title}</h3>
            <p className="text-[11px] text-muted leading-relaxed">{card.desc}</p>
          </div>
        ))}
      </div>

      {/* Interactive AWS Execution & Zero-Peek Simulator */}
      <section className="rounded-2xl border border-rim bg-[#141816] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-cream">
              Interactive AWS Flow Simulator
            </h3>
            <p className="text-xs text-muted">
              Simulate how Cognito, AppSync, santa-engine Lambda, and DynamoDB GSIs execute each
              action
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-screen border border-rim font-mono text-[10px] text-amber">
            {activeFlow.operation}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {SIM_FLOWS.map((flow) => {
              const active = flow.id === selectedFlowId;
              return (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => runFlowSimulation(flow.id)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                    active ? 'hw-key-pine text-white' : 'hw-key text-muted hover:text-cream'
                  }`}
                >
                  {flow.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => runFlowSimulation(selectedFlowId)}
            className="px-2.5 py-1 rounded-lg hw-key-berry text-white font-mono text-[10px] font-semibold shrink-0"
          >
            {tracing ? 'RUNNING TRACE…' : '▶ SIMULATE TRACE'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-xl bg-screen border border-rim p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
              <span className="text-pineGlow">EXECUTION PIPELINE</span>
              <span className="text-muted truncate">GSI: {activeFlow.gsiUsed}</span>
            </div>
            <ul className="space-y-1.5 text-xs">
              {activeFlow.steps.map((step, idx) => {
                const reached = idx < traceStep;
                const current = tracing && idx === traceStep - 1;
                return (
                  <li
                    key={step}
                    className={`leading-relaxed flex items-start gap-2 transition-opacity ${
                      reached ? 'opacity-100 text-cream' : 'opacity-35 text-muted'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                        current ? 'led-amber' : reached ? 'led-green' : 'bg-muted/40'
                      }`}
                    />
                    <span>{step}</span>
                  </li>
                );
              })}
            </ul>
            <p className="pt-2 border-t border-rim text-[11px] text-amber">
              Zero-Peek Guarantee: {activeFlow.securityNote}
            </p>
          </div>

          <div className="rounded-xl bg-screen border border-rim p-3 overflow-x-auto">
            <div className="flex items-center justify-between mb-1.5 font-mono text-[10px] text-muted">
              <span className="text-pineGlow">SIMULATED APPSYNC PAYLOAD</span>
              <span>IAM / Cognito sub</span>
            </div>
            <pre className="font-mono text-[11px] text-cream leading-relaxed whitespace-pre">
              {activeFlow.payloadPreview}
            </pre>
          </div>
        </div>
      </section>

      {/* Simple Abstract Dropout Walkthrough */}
      <section className="rounded-2xl border border-rim bg-[#141816] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-cream">
              How Dropout Fix Works (3-Tier Chain Repair)
            </h3>
            <p className="text-xs text-muted">
              When Node 2 drops out, only Node 1 updates—everyone else keeps their match and
              already-shipped gifts are protected.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimulatedDrop((v) => !v)}
            className="px-3.5 py-1.5 rounded-xl hw-key-pine text-white font-mono text-xs font-semibold"
          >
            {simulatedDrop ? 'RESET EXAMPLE' : 'DROP NODE 2'}
          </button>
        </div>

        <div className="rounded-xl bg-screen border border-rim p-3.5 font-mono text-xs sm:text-sm text-pineGlow">
          {!simulatedDrop ? (
            <span>[1] → [2] → [3] → [4] → [1]</span>
          ) : (
            <span>
              [1] →→ <span className="line-through text-berry">[2]</span> → [3] → [4] → [1]
            </span>
          )}
        </div>

        {simulatedDrop && (
          <p className="text-xs text-pineGlow">
            Fixed via DIRECT_SPLICE: [1] now buys for [3]. Nodes [3] and [4] keep their original
            gifts, and Node 2&apos;s Q&amp;A thread is archived.
          </p>
        )}
      </section>

      {/* Real Schema Authorization Snippets */}
      <section className="rounded-2xl border border-rim bg-screen p-4 overflow-x-auto space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-pineGlow">
            amplify/data/resource.ts · {activeSnippet.title}
          </span>
          <div className="flex flex-wrap gap-1">
            {(Object.keys(SCHEMA_SNIPPETS) as SnippetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSnippetId(id)}
                className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                  snippetId === id
                    ? 'bg-pine/20 border border-pine/50 text-pineGlow'
                    : 'bg-panel border border-rim text-muted hover:text-cream'
                }`}
              >
                {SCHEMA_SNIPPETS[id].label}
              </button>
            ))}
          </div>
        </div>
        <pre className="font-mono text-xs text-cream leading-relaxed whitespace-pre">
          {activeSnippet.code}
        </pre>
      </section>
    </div>
  );
}
