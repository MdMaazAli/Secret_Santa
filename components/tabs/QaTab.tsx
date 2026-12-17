'use client';

import React, { useMemo, useState } from 'react';
import type { GroupStatus, QaMessageView, QaPerspective } from '@/lib/types';

interface QaTabProps {
  groupStatus: GroupStatus;
  messages: QaMessageView[];
  sending: boolean;
  onSendMessage: (perspective: QaPerspective, body: string) => Promise<void>;
  onMarkThreadRead: (perspective: QaPerspective) => Promise<void>;
}

const QUICK_PROMPTS = ['T-shirt size?', 'Coffee or tea?', 'Any allergies?', 'Favorite color?'];

export function QaTab({
  groupStatus,
  messages,
  sending,
  onSendMessage,
  onMarkThreadRead,
}: QaTabProps) {
  const [toRecipientDraft, setToRecipientDraft] = useState('');
  const [toSantaDraft, setToSantaDraft] = useState('');

  const visibleMessages = useMemo(() => messages.filter((m) => !m.isArchived), [messages]);
  const toRecipientThread = useMemo(
    () => visibleMessages.filter((m) => m.perspective === 'TO_RECIPIENT'),
    [visibleMessages]
  );
  const fromSantaThread = useMemo(
    () => visibleMessages.filter((m) => m.perspective === 'FROM_SANTA'),
    [visibleMessages]
  );

  const unreadRecipient = toRecipientThread.filter((m) => !m.isRead && m.senderRole !== 'ME').length;
  const unreadSanta = fromSantaThread.filter((m) => !m.isRead && m.senderRole !== 'ME').length;

  if (groupStatus === 'OPEN') {
    return (
      <div className="cozy-window rounded-2xl p-8 text-center max-w-lg mx-auto space-y-2">
        <p className="font-mono text-xs text-amber">CHAT LOCKED</p>
        <h2 className="font-display text-xl font-bold text-cream">Secret Chat opens after the draw</h2>
        <p className="text-xs text-muted">
          Ask whoever you drew for sizes or preferences without giving away who you are.
        </p>
      </div>
    );
  }

  const submit = async (
    e: React.FormEvent,
    perspective: QaPerspective,
    draft: string,
    clear: () => void
  ) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    await onSendMessage(perspective, trimmed);
    clear();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Ask Your Match */}
      <section
        onMouseEnter={() => {
          if (unreadRecipient > 0) void onMarkThreadRead('TO_RECIPIENT');
        }}
        className="rounded-2xl border border-rim bg-[#141816] p-4 flex flex-col justify-between min-h-[340px]"
      >
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-rim">
            <div>
              <h3 className="font-display text-base font-semibold text-cream">Ask Your Match</h3>
              <p className="text-xs text-muted">Sent anonymously from &ldquo;Your Santa&rdquo;</p>
            </div>
            {unreadRecipient > 0 && (
              <button
                type="button"
                onClick={() => void onMarkThreadRead('TO_RECIPIENT')}
                className="px-2 py-0.5 rounded-md bg-berry/20 border border-berry/40 font-mono text-[10px] text-berry"
              >
                {unreadRecipient} new
              </button>
            )}
          </div>

          <div className="py-3 space-y-2 max-h-56 overflow-y-auto cozy-scroll pr-1">
            {toRecipientThread.length === 0 ? (
              <p className="text-xs text-muted">No messages yet. Pick a quick question below.</p>
            ) : (
              toRecipientThread.map((msg) => {
                const mine = msg.senderRole === 'ME';
                return (
                  <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] px-3 py-2 rounded-xl text-xs border ${
                        mine
                          ? 'bg-berry/15 border-berry/40 text-cream'
                          : 'bg-pine/15 border-pine/40 text-cream'
                      }`}
                    >
                      <p className="font-mono text-[9px] uppercase text-muted mb-0.5">
                        {mine ? 'You' : 'Your Match'}
                      </p>
                      <p>{msg.body}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-rim">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setToRecipientDraft(prompt)}
                className="px-2.5 py-1 rounded-lg hw-key text-[11px] text-muted hover:text-cream"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) =>
              submit(e, 'TO_RECIPIENT', toRecipientDraft, () => setToRecipientDraft(''))
            }
            className="flex gap-2"
          >
            <input
              type="text"
              value={toRecipientDraft}
              onChange={(e) => setToRecipientDraft(e.target.value)}
              placeholder="Write a quick note…"
              className="flex-1 px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono text-xs font-bold disabled:opacity-50"
            >
              SEND
            </button>
          </form>
        </div>
      </section>

      {/* From Your Secret Santa */}
      <section
        onMouseEnter={() => {
          if (unreadSanta > 0) void onMarkThreadRead('FROM_SANTA');
        }}
        className="rounded-2xl border border-rim bg-[#141816] p-4 flex flex-col justify-between min-h-[340px]"
      >
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-rim">
            <div>
              <h3 className="font-display text-base font-semibold text-cream">
                From Your Santa
              </h3>
              <p className="text-xs text-muted">Reply without knowing who they are</p>
            </div>
            {unreadSanta > 0 && (
              <button
                type="button"
                onClick={() => void onMarkThreadRead('FROM_SANTA')}
                className="px-2 py-0.5 rounded-md bg-pine/20 border border-pine/40 font-mono text-[10px] text-pineGlow"
              >
                {unreadSanta} new
              </button>
            )}
          </div>

          <div className="py-3 space-y-2 max-h-60 overflow-y-auto cozy-scroll pr-1">
            {fromSantaThread.length === 0 ? (
              <p className="text-xs text-muted">No questions from your Santa yet.</p>
            ) : (
              fromSantaThread.map((msg) => {
                const mine = msg.senderRole === 'ME';
                return (
                  <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] px-3 py-2 rounded-xl text-xs border ${
                        mine
                          ? 'bg-berry/15 border-berry/40 text-cream'
                          : 'bg-pine/15 border-pine/40 text-cream'
                      }`}
                    >
                      <p className="font-mono text-[9px] uppercase text-muted mb-0.5">
                        {mine ? 'You' : 'Your Santa'}
                      </p>
                      <p>{msg.body}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => submit(e, 'FROM_SANTA', toSantaDraft, () => setToSantaDraft(''))}
          className="flex gap-2 pt-3 border-t border-rim"
        >
          <input
            type="text"
            value={toSantaDraft}
            onChange={(e) => setToSantaDraft(e.target.value)}
            placeholder="Reply to your Santa…"
            className="flex-1 px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 rounded-xl hw-key-pine text-white font-mono text-xs font-bold disabled:opacity-50"
          >
            REPLY
          </button>
        </form>
      </section>
    </div>
  );
}
