import type { QaMessageMeta, SantaVibeId } from './types';

export interface SantaVibePreset {
  id: SantaVibeId;
  label: string;
  badge: string;
  toneClass: string;
}

export const SANTA_VIBES: SantaVibePreset[] = [
  {
    id: 'CLASSIC',
    label: 'Classic Santa',
    badge: 'CLASSIC',
    toneClass: 'bg-panel border-rim text-muted',
  },
  {
    id: 'CHAOTIC_ELF',
    label: 'Chaotic Elf',
    badge: 'CHAOTIC ELF',
    toneClass: 'bg-berry/20 border-berry/50 text-berry',
  },
  {
    id: 'COZY_GRANDMA',
    label: 'Cozy Grandma',
    badge: 'COZY GRANDMA',
    toneClass: 'bg-amber/15 border-amber/50 text-amber',
  },
  {
    id: 'PANIC_SANTA',
    label: 'Last-Minute Panic',
    badge: 'PANIC MODE',
    toneClass: 'bg-berry/15 border-amber/50 text-warmFrame',
  },
  {
    id: 'DETECTIVE',
    label: 'Gift Detective',
    badge: 'DETECTIVE',
    toneClass: 'bg-pine/20 border-pine/50 text-pineGlow',
  },
];

export const VIBE_BY_ID: Record<SantaVibeId, SantaVibePreset> = Object.fromEntries(
  SANTA_VIBES.map((v) => [v.id, v])
) as Record<SantaVibeId, SantaVibePreset>;

export interface PromptCategory {
  category: string;
  prompts: string[];
}

export const QA_PROMPT_GROUPS: PromptCategory[] = [
  {
    category: 'Sizing & Basics',
    prompts: ['T-shirt / hoodie size?', 'Any allergies or hard nos?'],
  },
  {
    category: 'Taste & Vibe',
    prompts: ['Sweet, spicy, or savory?', 'Desk gadget or cozy wearable?'],
  },
  {
    category: 'Playful',
    prompts: ['Ideal Sunday in 3 words?', 'Favorite ₹200 comfort treat?'],
  },
];

export const DARE_STARTERS: string[] = [
  'Tell me the worst Secret Santa gift you have ever received.',
  'Describe your gift vibe using only 3 emojis or 3 words.',
  'Confess one guilty-pleasure snack you never share.',
  'Guess my city or favorite drink in your next reply!',
];

export const CLUE_STARTERS: string[] = [
  'Hint: We have never lived in the same city.',
  'Hint: My go-to winter drink costs under ₹50.',
  'Hint: Look closely at the Friends tab—my icebreaker is a dead giveaway.',
  'Hint: My first name starts with a letter in the first half of the alphabet.',
];

export interface IcebreakerPrompt {
  id: string;
  shortLabel: string;
  question: string;
  quickOptions?: string[];
  placeholder: string;
}

export const ICEBREAKER_PROMPTS: IcebreakerPrompt[] = [
  {
    id: 'snack_vibe',
    shortLabel: 'Snack Vibe',
    question: 'Sweet, spicy, or savory when snacking?',
    quickOptions: ['Sweet tooth', 'Spicy & crunchy', 'Savory / salty', 'Chai & coffee only'],
    placeholder: 'Or type your favorite snack…',
  },
  {
    id: 'gift_style',
    shortLabel: 'Gift Style',
    question: 'Pick one vibe for your mystery gift:',
    quickOptions: ['Cozy wearable', 'Desk toy / tech', 'Edible treat', 'Surprise me!'],
    placeholder: 'Or describe your ideal gift style…',
  },
  {
    id: 'hard_no',
    shortLabel: 'Hard No',
    question: 'One thing your Santa should NEVER buy you?',
    quickOptions: ['No mugs please', 'No scented candles', 'No keychains', 'Anything goes!'],
    placeholder: 'e.g. Allergic to nuts, no neon colors…',
  },
  {
    id: 'sunday_vibe',
    shortLabel: 'Winter Sunday',
    question: 'Your ideal cozy winter evening in 3 words?',
    placeholder: 'e.g. Masala chai, blanket, thriller',
  },
  {
    id: 'worst_gift',
    shortLabel: 'Worst Gift',
    question: 'Funniest or weirdest gift you have ever received?',
    placeholder: 'e.g. A single neon green sock',
  },
  {
    id: 'color_palette',
    shortLabel: 'Color Palette',
    question: 'Go-to color palette for clothes or desk gear?',
    quickOptions: ['Matte black', 'Forest green', 'Warm earth / beige', 'Bright & loud'],
    placeholder: 'Or write your favorite colors…',
  },
];

export function getDailyIcebreakerIndex(date = new Date()): number {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diffDays = Math.floor((date.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays % ICEBREAKER_PROMPTS.length;
}

export function parseIcebreakersJson(raw?: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function parseQaMetaJson(raw?: string | null): QaMessageMeta | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as QaMessageMeta;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}
