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

export function AwsArchitectureTab() {
  const [simulatedDrop, setSimulatedDrop] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { tag: 'Amplify Hosting', title: 'Next.js Web App', desc: 'Builds and serves the app over HTTPS.' },
          { tag: 'Amazon Cognito', title: 'User Sign-In', desc: 'Checks who you are before any data is returned.' },
          { tag: 'AWS Lambda', title: 'santa-engine', desc: 'Draws names, checks off-limits rules, and fixes dropouts.' },
          { tag: 'DynamoDB + AppSync', title: 'Row Locks', desc: 'Only lets you read your own match and private wishlist.' },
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

      {/* Simple Abstract Dropout Walkthrough */}
      <section className="rounded-2xl border border-rim bg-screen/85 p-4 sm:p-5 space-y-3 shadow-inner">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-cream">
              How Dropout Fix Works
            </h3>
            <p className="text-xs text-muted">
              Example with numbered nodes: when Node 2 drops out, only Node 1 updates—everyone
              else keeps their match.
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
            Fixed: [1] now buys for [3]. Nodes [3] and [4] keep their original gifts.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-rim bg-screen p-4 overflow-x-auto">
        <div className="flex items-center justify-between mb-2 font-mono text-[10px] text-muted">
          <span className="text-pineGlow">amplify/data/resource.ts</span>
          <span>DynamoDB Owner Lock</span>
        </div>
        <pre className="font-mono text-xs text-cream leading-relaxed whitespace-pre">
          {SCHEMA_SNIPPET}
        </pre>
      </section>
    </div>
  );
}
