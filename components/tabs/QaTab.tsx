'use client';

import React, { useMemo, useState } from 'react';
import {
  CLUE_STARTERS,
  DARE_STARTERS,
  QA_PROMPT_GROUPS,
  SANTA_VIBES,
  VIBE_BY_ID,
} from '@/lib/game-prompts';
import type {
  GroupStatus,
  QaMessageKind,
  QaMessageMeta,
  QaMessageView,
  QaPerspective,
  SantaVibeId,
} from '@/lib/types';

interface QaTabProps {
  groupStatus: GroupStatus;
  messages: QaMessageView[];
  sending: boolean;
  busyAction: string | null;
  onSendMessage: (
    perspective: QaPerspective,
    body: string,
    options?: {
      kind?: QaMessageKind;
      vibeTag?: SantaVibeId;
      meta?: QaMessageMeta | null;
    }
  ) => Promise<void>;
  onGuessBluff: (messageId: string, guessedIndex: number) => Promise<void>;
  onRevealClue: (messageId: string) => Promise<void>;
  onMarkThreadRead: (perspective: QaPerspective) => Promise<void>;
}

const COMPOSE_MODES: { id: QaMessageKind; label: string }[] = [
  { id: 'TEXT', label: 'Note' },
  { id: 'CLUE', label: 'Clue' },
  { id: 'BLUFF', label: '2 Truths 1 Lie' },
  { id: 'DARE', label: 'Dare' },
];

export function QaTab({
  groupStatus,
  messages,
  sending,
  busyAction,
  onSendMessage,
  onGuessBluff,
  onRevealClue,
  onMarkThreadRead,
}: QaTabProps) {
  const [composeMode, setComposeMode] = useState<QaMessageKind>('TEXT');
  const [vibeTag, setVibeTag] = useState<SantaVibeId>('CLASSIC');
  const [replyVibeTag, setReplyVibeTag] = useState<SantaVibeId>('CLASSIC');
  const [toRecipientDraft, setToRecipientDraft] = useState('');
  const [toSantaDraft, setToSantaDraft] = useState('');
  const [bluffOptions, setBluffOptions] = useState<[string, string, string]>(['', '', '']);
  const [bluffLieIndex, setBluffLieIndex] = useState<number>(2);
  const [promptCatIdx, setPromptCatIdx] = useState(0);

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
          Drop wrapped clues, 2 Truths &amp; 1 Lie bluffs, and dares without giving away who you
          are.
        </p>
      </div>
    );
  }

  const submitRecipientMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (composeMode === 'BLUFF') {
      const cleaned = bluffOptions.map((o) => o.trim());
      if (cleaned.some((o) => !o)) return;
      await onSendMessage('TO_RECIPIENT', '2 Truths & 1 Lie — spot the lie!', {
        kind: 'BLUFF',
        vibeTag,
        meta: { options: cleaned, lieIndex: bluffLieIndex },
      });
      setBluffOptions(['', '', '']);
      setComposeMode('TEXT');
      return;
    }

    const trimmed = toRecipientDraft.trim();
    if (!trimmed) return;
    await onSendMessage('TO_RECIPIENT', trimmed, {
      kind: composeMode,
      vibeTag,
    });
    setToRecipientDraft('');
  };

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = toSantaDraft.trim();
    if (!trimmed) return;
    await onSendMessage('FROM_SANTA', trimmed, {
      kind: 'TEXT',
      vibeTag: replyVibeTag,
    });
    setToSantaDraft('');
  };

  const renderMessageCard = (msg: QaMessageView, peerLabel: string, allowReplyShortcut = false) => {
    const mine = msg.senderRole === 'ME';
    const vibe = msg.vibeTag && msg.vibeTag !== 'CLASSIC' ? VIBE_BY_ID[msg.vibeTag] : null;
    const isBluff = msg.kind === 'BLUFF' && (msg.meta?.options?.length ?? 0) === 3;
    const isWrappedClue = msg.kind === 'CLUE' && msg.meta?.wrapped && !msg.meta?.revealed;
    const isDare = msg.kind === 'DARE';

    const cardTone = isBluff
      ? 'bg-[#1D1B15] border-amber/45 text-cream'
      : msg.kind === 'CLUE'
        ? 'bg-[#1C1A13] border-warmFrame/50 text-cream'
        : isDare
          ? 'bg-[#221619] border-berry/50 text-cream'
          : mine
            ? 'bg-berry/15 border-berry/40 text-cream'
            : 'bg-pine/15 border-pine/40 text-cream';

    return (
      <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
        <div className={`max-w-[88%] px-3 py-2.5 rounded-xl text-xs border space-y-2 ${cardTone}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[9px] uppercase text-muted">
              {mine ? 'You' : peerLabel}
            </span>
            {vibe && (
              <span
                className={`px-1.5 py-0.5 rounded border font-mono text-[9px] ${vibe.toneClass}`}
              >
                {vibe.badge}
              </span>
            )}
            {msg.kind === 'CLUE' && (
              <span className="px-1.5 py-0.5 rounded bg-warmFrame/20 border border-warmFrame/50 font-mono text-[9px] text-warmFrame">
                SECRET CLUE
              </span>
            )}
            {isDare && (
              <span className="px-1.5 py-0.5 rounded bg-berry/20 border border-berry/50 font-mono text-[9px] text-berry">
                DARE
              </span>
            )}
            {isBluff && (
              <span className="px-1.5 py-0.5 rounded bg-amber/15 border border-amber/45 font-mono text-[9px] text-amber">
                2 TRUTHS · 1 LIE
              </span>
            )}
          </div>

          {isWrappedClue ? (
            <div className="rounded-lg bg-screen/70 border border-dashed border-warmFrame/50 p-2.5 text-center space-y-2">
              <p className="text-[11px] text-muted">
                Your Santa left a spoiler-wrapped clue. Ready to peek?
              </p>
              <button
                type="button"
                onClick={() => void onRevealClue(msg.id)}
                className="px-3 py-1 rounded-lg hw-key font-mono text-[10px] text-warmFrame font-semibold"
              >
                Unwrap Clue
              </button>
            </div>
          ) : isBluff ? (
            <div className="space-y-1.5">
              <p className="text-[11px] text-muted">
                {mine
                  ? typeof msg.meta?.guessedIndex === 'number'
                    ? msg.meta.wasCorrect
                      ? 'Your match spotted your lie!'
                      : 'You fooled your match!'
                    : 'Waiting for your match to spot the lie…'
                  : typeof msg.meta?.guessedIndex === 'number'
                    ? msg.meta.wasCorrect
                      ? 'Nice catch — you spotted the lie!'
                      : 'Fooled! You picked a truth.'
                    : 'Tap the statement you think is the LIE:'}
              </p>
              <div className="space-y-1">
                {msg.meta?.options?.map((opt, idx) => {
                  const guessedIdx = msg.meta?.guessedIndex;
                  const lieIdx = msg.meta?.lieIndex;
                  const resolved = typeof guessedIdx === 'number';
                  const isLie = typeof lieIdx === 'number' && idx === lieIdx;
                  const isPicked = resolved && idx === guessedIdx;
                  const canClick = !mine && !resolved && busyAction !== `bluff:${msg.id}`;

                  let btnStyle = 'bg-screen/80 border-rim text-cream hover:border-amber/60';
                  if (resolved || (mine && typeof lieIdx === 'number')) {
                    if (isLie) {
                      btnStyle = 'bg-berry/20 border-berry/60 text-cream';
                    } else if (isPicked) {
                      btnStyle = 'bg-amber/15 border-amber/50 text-cream';
                    } else {
                      btnStyle = 'bg-pine/15 border-pine/40 text-cream/85';
                    }
                  }

                  return (
                    <button
                      key={`${msg.id}-opt-${idx}`}
                      type="button"
                      disabled={!canClick}
                      onClick={() => void onGuessBluff(msg.id, idx)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 transition-colors disabled:cursor-default ${btnStyle}`}
                    >
                      <span>
                        <span className="font-mono text-muted mr-1.5">{idx + 1}.</span>
                        {opt}
                      </span>
                      {(resolved || mine) && isLie && (
                        <span className="font-mono text-[9px] text-berry shrink-0">LIE</span>
                      )}
                      {resolved && isPicked && !isLie && (
                        <span className="font-mono text-[9px] text-amber shrink-0">YOUR PICK</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="leading-relaxed">{msg.body}</p>
          )}

          {allowReplyShortcut && isDare && !mine && (
            <button
              type="button"
              onClick={() => setToSantaDraft(`Dare accepted: `)}
              className="px-2 py-0.5 rounded bg-screen/80 border border-berry/40 font-mono text-[10px] text-berry hover:text-cream"
            >
              Reply to Dare →
            </button>
          )}
        </div>
      </div>
    );
  };

  const activePromptGroup = QA_PROMPT_GROUPS[promptCatIdx] ?? QA_PROMPT_GROUPS[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Ask Your Match */}
      <section
        onMouseEnter={() => {
          if (unreadRecipient > 0) void onMarkThreadRead('TO_RECIPIENT');
        }}
        className="rounded-2xl border border-rim bg-[#141816] p-4 flex flex-col justify-between min-h-[380px] gap-3"
      >
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-rim">
            <div>
              <h3 className="font-display text-base font-semibold text-cream">Ask Your Match</h3>
              <p className="text-xs text-muted">
                Send questions, wrapped clues, 2 Truths &amp; 1 Lie, or dares
              </p>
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

          <div className="py-3 space-y-2.5 max-h-56 overflow-y-auto cozy-scroll pr-1">
            {toRecipientThread.length === 0 ? (
              <p className="text-xs text-muted">
                No messages yet. Pick a Santa Voice &amp; drop a question, clue, or bluff below!
              </p>
            ) : (
              toRecipientThread.map((msg) => renderMessageCard(msg, 'Your Match'))
            )}
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-rim">
          {/* Santa Voice Selector */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[10px] text-muted mr-1">VOICE:</span>
            {SANTA_VIBES.map((v) => {
              const active = vibeTag === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVibeTag(v.id)}
                  className={`px-2 py-0.5 rounded-md border font-mono text-[10px] transition-colors ${
                    active ? v.toneClass : 'border-rim/60 text-muted hover:text-cream'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>

          {/* Card Type Switcher */}
          <div className="flex flex-wrap gap-1">
            {COMPOSE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setComposeMode(m.id)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-semibold transition-colors ${
                  composeMode === m.id
                    ? 'hw-key-berry text-white'
                    : 'hw-key text-muted hover:text-cream'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Contextual Starters */}
          {composeMode === 'TEXT' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                {QA_PROMPT_GROUPS.map((grp, idx) => (
                  <button
                    key={grp.category}
                    type="button"
                    onClick={() => setPromptCatIdx(idx)}
                    className={`font-mono text-[10px] ${
                      promptCatIdx === idx ? 'text-warmFrame underline' : 'text-muted hover:text-cream'
                    }`}
                  >
                    {grp.category}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activePromptGroup.prompts.map((prompt) => (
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
            </div>
          )}

          {composeMode === 'CLUE' && (
            <div className="flex flex-wrap gap-1.5">
              {CLUE_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setToRecipientDraft(starter)}
                  className="px-2.5 py-1 rounded-lg hw-key text-[11px] text-warmFrame/90 hover:text-cream text-left"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}

          {composeMode === 'DARE' && (
            <div className="flex flex-wrap gap-1.5">
              {DARE_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setToRecipientDraft(starter)}
                  className="px-2.5 py-1 rounded-lg hw-key text-[11px] text-berry/90 hover:text-cream text-left"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}

          {/* Composer Form */}
          {composeMode === 'BLUFF' ? (
            <form onSubmit={submitRecipientMessage} className="space-y-2">
              <p className="text-[11px] text-muted">
                Write 3 facts about yourself—mark which one is the <strong>LIE</strong>:
              </p>
              {([0, 1, 2] as const).map((idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBluffLieIndex(idx)}
                    className={`px-2 py-1.5 rounded-lg border font-mono text-[10px] shrink-0 ${
                      bluffLieIndex === idx
                        ? 'bg-berry/25 border-berry text-berry font-bold'
                        : 'bg-screen border-rim text-muted hover:text-cream'
                    }`}
                  >
                    {bluffLieIndex === idx ? 'LIE' : `TRUTH`}
                  </button>
                  <input
                    type="text"
                    maxLength={140}
                    required
                    value={bluffOptions[idx]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...bluffOptions] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setBluffOptions(next);
                    }}
                    placeholder={`Statement #${idx + 1}…`}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-screen border border-rim text-xs text-cream"
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={sending}
                className="w-full py-2 rounded-xl hw-key-berry text-white font-mono text-xs font-bold disabled:opacity-50"
              >
                SEND 2 TRUTHS &amp; 1 LIE
              </button>
            </form>
          ) : (
            <form onSubmit={submitRecipientMessage} className="flex gap-2">
              <input
                type="text"
                value={toRecipientDraft}
                onChange={(e) => setToRecipientDraft(e.target.value)}
                placeholder={
                  composeMode === 'CLUE'
                    ? 'Write a wrapped clue about who you are…'
                    : composeMode === 'DARE'
                      ? 'Send a playful dare or mini-challenge…'
                      : 'Write a quick note…'
                }
                className="flex-1 px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
              />
              <button
                type="submit"
                disabled={sending}
                className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono text-xs font-bold disabled:opacity-50"
              >
                {composeMode === 'CLUE'
                  ? 'WRAP'
                  : composeMode === 'DARE'
                    ? 'DARE'
                    : 'SEND'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* From Your Secret Santa */}
      <section
        onMouseEnter={() => {
          if (unreadSanta > 0) void onMarkThreadRead('FROM_SANTA');
        }}
        className="rounded-2xl border border-rim bg-[#141816] p-4 flex flex-col justify-between min-h-[380px] gap-3"
      >
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-rim">
            <div>
              <h3 className="font-display text-base font-semibold text-cream">From Your Santa</h3>
              <p className="text-xs text-muted">Unwrap clues, spot bluffs, and reply anonymously</p>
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

          <div className="py-3 space-y-2.5 max-h-64 overflow-y-auto cozy-scroll pr-1">
            {fromSantaThread.length === 0 ? (
              <p className="text-xs text-muted">
                No notes or clues from your Santa yet. Stay tuned!
              </p>
            ) : (
              fromSantaThread.map((msg) => renderMessageCard(msg, 'Your Santa', true))
            )}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-rim">
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[10px] text-muted mr-1">VIBE:</span>
            {SANTA_VIBES.map((v) => {
              const active = replyVibeTag === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setReplyVibeTag(v.id)}
                  className={`px-2 py-0.5 rounded-md border font-mono text-[10px] transition-colors ${
                    active ? v.toneClass : 'border-rim/60 text-muted hover:text-cream'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
          <form onSubmit={submitReply} className="flex gap-2">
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
        </div>
      </section>
    </div>
  );
}
