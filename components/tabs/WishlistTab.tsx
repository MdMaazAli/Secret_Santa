'use client';

import React from 'react';
import type { WishlistItemView } from '@/lib/types';

interface WishlistTabProps {
  items: WishlistItemView[];
  budgetInr: number;
  onOpenAddModal: () => void;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function WishlistTab({
  items,
  budgetInr,
  onOpenAddModal,
  onDeleteItem,
}: WishlistTabProps) {
  const cap = Math.max(budgetInr, 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-cream">My Wishlist</h2>
          <p className="text-xs text-muted">
            Private to you and whoever gets your name. Other friends only see how many items you
            added.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono text-xs font-bold"
        >
          + ADD GIFT IDEA
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rim bg-panel/60 p-10 text-center space-y-2">
          <p className="font-display text-base font-semibold text-cream">No gift ideas yet</p>
          <p className="text-xs text-muted">
            Add a few things under ₹{cap.toLocaleString('en-IN')} so your Santa knows what to pick.
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-2 px-4 py-2 rounded-xl hw-key-pine text-white font-mono text-xs font-semibold"
          >
            + ADD FIRST ITEM
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((item) => {
            const pct = Math.min(100, Math.round((item.priceInr / cap) * 100));
            const overBudget = item.priceInr > cap;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-rim bg-panel p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-cream leading-snug">
                      {item.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="text-muted hover:text-berry text-base leading-none px-1"
                    >
                      ×
                    </button>
                  </div>

                  <p className="mt-1 font-mono text-sm font-bold text-warmFrame">
                    ₹{item.priceInr.toLocaleString('en-IN')}
                  </p>

                  {item.note && (
                    <p className="mt-1.5 text-xs text-muted leading-relaxed">{item.note}</p>
                  )}
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-block text-xs font-mono text-pineGlow hover:underline"
                    >
                      Open link →
                    </a>
                  )}
                </div>

                <div className="pt-2 border-t border-rim space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={overBudget ? 'text-berry' : 'text-pineGlow'}>
                      {overBudget ? `Over ₹${cap.toLocaleString('en-IN')} cap` : 'Within budget'}
                    </span>
                    <span className="text-muted">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-screen overflow-hidden border border-rim/60">
                    <div
                      className={`h-full rounded-full ${overBudget ? 'bg-berry' : 'bg-pine'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
