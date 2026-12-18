'use client';

import React, { useState } from 'react';

const SCHEMA_SNIPPET = `Assignment: a.model({
  groupId: a.id().required(),
  giverUserId: a.string().required(),
  giverMemberId: a.id().required(),
  receiverMemberId: a.id().required(),
  giftStatus: a.enum(['PENDING', 'ORDERED', 'SHIPPED', 'DELIVERED']),
}).authorization((allow) => [
  // Only the buyer can read their own row; host cannot peek.
  allow.ownerDefinedIn('giverUserId').identityClaim('sub').to(['read']),
])`;

export function PublicCloudPreview() {
  const [simulatedDrop, setSimulatedDrop] = useState(false);

  return (
    <section id="cloud" className="scroll-mt-16 os-window rounded-2xl overflow-hidden">
      <div className="px-4 py-2.5 bg-[#151718] border-b border-rim flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono text-xs text-cream">
          <span className="w-2 h-2 rounded-full led-green" />
          <span>cloud_architecture.aws</span>
        </div>
        <span className="font-mono text-[10px] text-muted">Amplify Gen 2 · Zero-Peek Model</span>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { tag: 'Amplify Hosting', title: 'Next.js 16 Runtime', desc: 'Builds and serves SSR and static routes over HTTPS.' },
            { tag: 'Amazon Cognito', title: 'JWT Auth', desc: 'Issues verified identity tokens for API calls.' },
            { tag: 'AWS Lambda', title: 'santa-engine', desc: 'Stateless TypeScript solver running constrained graph passes.' },
            { tag: 'DynamoDB + AppSync', title: 'Data Layer', desc: 'Single-region GraphQL API backed by owner-scoped tables.' },
          ].map((card) => (
            <div key={card.tag} className="rounded-xl border border-rim bg-panel p-4 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded bg-pine/15 border border-pine/40 font-mono text-[10px] text-pineGlow">
                {card.tag}
              </span>
              <h3 className="font-display text-sm font-semibold text-cream">{card.title}</h3>
              <p className="text-xs text-muted leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>

        {/* Interactive Abstract Dropout Walkthrough */}
        <div className="rounded-2xl border border-rim bg-[#141816] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-cream">
                Interactive Dropout Fix Preview
              </h3>
              <p className="text-xs text-muted">
                When Node 2 drops out, only Node 1 updates—everyone else keeps their original gift.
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
              Fixed: [1] now buys for [3]. Nodes [3] and [4] keep their original matches intact.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-rim bg-screen p-4 overflow-x-auto cozy-scroll">
          <div className="flex items-center justify-between mb-2 font-mono text-[10px] text-muted">
            <span className="text-pineGlow">amplify/data/resource.ts</span>
            <span>DynamoDB Owner Lock</span>
          </div>
          <pre className="font-mono text-xs text-cream leading-relaxed whitespace-pre">
            {SCHEMA_SNIPPET}
          </pre>
        </div>
      </div>
    </section>
  );
}
