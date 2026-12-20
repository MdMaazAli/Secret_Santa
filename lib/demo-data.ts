import {
  repairDropoutChain,
  solveConstrainedDraw,
  type AssignmentRecord,
} from '@/amplify/functions/santa-engine/solver';
import type {
  ExclusionView,
  GiftStatus,
  GroupPulseView,
  GroupView,
  MatchDetailsView,
  MemberSecretView,
  MemberView,
  QaMessageKind,
  QaMessageMeta,
  QaMessageView,
  QaPerspective,
  RevealPairView,
  SantaVibeId,
  WishlistItemView,
} from './types';

export interface DemoAssignment {
  id: string;
  giverUserId: string;
  giverMemberId: string;
  receiverMemberId: string;
  giftStatus: GiftStatus;
  revealedAt: string | null;
  reassignedNotice: string | null;
  updatedAtLabel: string | null;
}

export interface DemoQaMessage extends QaMessageView {
  viewerUserId: string;
}

export interface DemoState {
  group: GroupView;
  members: MemberView[];
  secrets: Record<string, MemberSecretView>;
  exclusions: ExclusionView[];
  wishlists: WishlistItemView[];
  assignments: DemoAssignment[];
  qaMessages: DemoQaMessage[];
  bluffSecrets: Record<string, number>;
  currentUserId: string;
}

export function maskAddress(city: string, pinCode?: string | null): string {
  return `••• •••••••, ${city}${pinCode ? ` ${pinCode}` : ''}`;
}

export function createInitialDemoState(): DemoState {
  const group: GroupView = {
    id: 'demo-group-1',
    name: 'Winter Crew Gift Exchange',
    inviteCode: 'SANTA-2026-IN',
    budgetInr: 1000,
    exchangeDate: '2026-12-24',
    hostUserId: 'user-aarav',
    status: 'OPEN',
  };

  const members: MemberView[] = [
    {
      id: 'm-aarav',
      groupId: group.id,
      userId: 'user-aarav',
      displayName: 'Aarav Sharma',
      city: 'New Delhi',
      householdTag: 'delhi-flat',
      role: 'HOST',
      isActive: true,
      wishlistCount: 2,
      icebreakers: {
        snack_vibe: 'Chai & coffee only',
        gift_style: 'Desk toy / tech',
        hard_no: 'No mugs please',
      },
    },
    {
      id: 'm-priya',
      groupId: group.id,
      userId: 'user-priya',
      displayName: 'Priya Nair',
      city: 'Bengaluru',
      householdTag: 'delhi-flat',
      role: 'MEMBER',
      isActive: true,
      wishlistCount: 2,
      icebreakers: {
        snack_vibe: 'Spicy & crunchy',
        gift_style: 'Cozy wearable',
        sunday_vibe: 'Filter coffee, rain, jazz',
      },
    },
    {
      id: 'm-rohan',
      groupId: group.id,
      userId: 'user-rohan',
      displayName: 'Rohan Verma',
      city: 'Mumbai',
      householdTag: null,
      role: 'MEMBER',
      isActive: true,
      wishlistCount: 2,
      icebreakers: {
        snack_vibe: 'Savory / salty',
        gift_style: 'Desk toy / tech',
        color_palette: 'Matte black',
      },
    },
    {
      id: 'm-ananya',
      groupId: group.id,
      userId: 'user-ananya',
      displayName: 'Ananya Sen',
      city: 'Kolkata',
      householdTag: null,
      role: 'MEMBER',
      isActive: true,
      wishlistCount: 1,
      icebreakers: {
        snack_vibe: 'Sweet tooth',
        hard_no: 'No scented candles',
        worst_gift: 'A 2019 calendar in 2023',
      },
    },
    {
      id: 'm-kabir',
      groupId: group.id,
      userId: 'user-kabir',
      displayName: 'Kabir Kulkarni',
      city: 'Pune',
      householdTag: null,
      role: 'MEMBER',
      isActive: true,
      wishlistCount: 1,
      icebreakers: {
        snack_vibe: 'Spicy & crunchy',
        gift_style: 'Surprise me!',
        color_palette: 'Forest green',
      },
    },
    {
      id: 'm-meera',
      groupId: group.id,
      userId: 'user-meera',
      displayName: 'Meera Iyer',
      city: 'Chennai',
      householdTag: null,
      role: 'MEMBER',
      isActive: true,
      wishlistCount: 1,
      icebreakers: {
        snack_vibe: 'Sweet tooth',
        gift_style: 'Cozy wearable',
        sunday_vibe: 'Books, matcha, fairy lights',
      },
    },
  ];

  const secrets: Record<string, MemberSecretView> = {
    'user-aarav': {
      email: 'aarav@example.in',
      pinCode: '110016',
      fullAddress: 'B-24, Hauz Khas Enclave, New Delhi 110016',
    },
    'user-priya': {
      email: 'priya@example.in',
      pinCode: '560038',
      fullAddress: '402 Maple Residency, 100ft Road, Indiranagar, Bengaluru 560038',
    },
    'user-rohan': {
      email: 'rohan@example.in',
      pinCode: '400050',
      fullAddress: '14 Sea Breeze, Chapel Road, Bandra West, Mumbai 400050',
    },
    'user-ananya': {
      email: 'ananya@example.in',
      pinCode: '700029',
      fullAddress: '18 Lake Terrace, Ballygunge, Kolkata 700029',
    },
    'user-kabir': {
      email: 'kabir@example.in',
      pinCode: '411004',
      fullAddress: '701 Deccan Crest, FC Road, Pune 411004',
    },
    'user-meera': {
      email: 'meera@example.in',
      pinCode: '600020',
      fullAddress: '22 Lattice Bridge Road, Adyar, Chennai 600020',
    },
  };

  const exclusions: ExclusionView[] = [
    {
      id: 'ex-1',
      groupId: group.id,
      fromMemberId: 'm-rohan',
      toMemberId: 'm-ananya',
      isDirected: false,
      reason: 'Siblings',
    },
  ];

  const wishlists: WishlistItemView[] = [
    {
      id: 'w-1',
      groupId: group.id,
      memberId: 'm-aarav',
      userId: 'user-aarav',
      title: 'Stainless Pour-Over Kettle',
      priceInr: 950,
      note: 'Matte black preferred',
    },
    {
      id: 'w-2',
      groupId: group.id,
      memberId: 'm-aarav',
      userId: 'user-aarav',
      title: 'Dot-Grid Hardcover Notebook',
      priceInr: 499,
      note: 'A5 size, 120gsm paper',
    },
    {
      id: 'w-3',
      groupId: group.id,
      memberId: 'm-priya',
      userId: 'user-priya',
      title: 'Chikmagalur Filter Coffee Trio',
      priceInr: 1150,
      note: 'Whole bean or medium grind (slightly over cap!)',
    },
    {
      id: 'w-4',
      groupId: group.id,
      memberId: 'm-priya',
      userId: 'user-priya',
      title: 'Ceramic Matcha Whisk Bowl',
      priceInr: 820,
      note: 'Sage green glaze',
    },
    {
      id: 'w-5',
      groupId: group.id,
      memberId: 'm-rohan',
      userId: 'user-rohan',
      title: 'Type-C Braided Desk Cable Set',
      priceInr: 680,
      note: '2m length',
    },
    {
      id: 'w-6',
      groupId: group.id,
      memberId: 'm-rohan',
      userId: 'user-rohan',
      title: 'Warm Merino Beanie',
      priceInr: 890,
      note: 'Charcoal or pine green',
    },
    {
      id: 'w-7',
      groupId: group.id,
      memberId: 'm-ananya',
      userId: 'user-ananya',
      title: 'Darjeeling First Flush Loose Leaf',
      priceInr: 790,
      note: '200g tin',
    },
    {
      id: 'w-8',
      groupId: group.id,
      memberId: 'm-kabir',
      userId: 'user-kabir',
      title: 'Mechanical Switch Keycap Puller + Desk Mat',
      priceInr: 920,
      note: 'Dark forest theme',
    },
    {
      id: 'w-9',
      groupId: group.id,
      memberId: 'm-meera',
      userId: 'user-meera',
      title: 'Scented Cedarwood Soy Candle',
      priceInr: 750,
      note: 'Glass jar',
    },
  ];

  return {
    group,
    members,
    secrets,
    exclusions,
    wishlists,
    assignments: [],
    qaMessages: [],
    bluffSecrets: {},
    currentUserId: 'user-aarav',
  };
}

export function runDemoDraw(state: DemoState): DemoState {
  const pairs = solveConstrainedDraw(
    state.members.map((m) => ({
      memberId: m.id,
      isActive: m.isActive,
      householdTag: m.householdTag,
      lastYearTargetMemberId: m.lastYearTargetMemberId,
    })),
    state.exclusions.map((e) => ({
      fromMemberId: e.fromMemberId,
      toMemberId: e.toMemberId,
      isDirected: e.isDirected,
    }))
  );

  const memberById = new Map(state.members.map((m) => [m.id, m]));
  const assignments: DemoAssignment[] = pairs.map((p, idx) => ({
    id: `demo-asgn-${idx + 1}`,
    giverUserId: memberById.get(p.giverMemberId)!.userId,
    giverMemberId: p.giverMemberId,
    receiverMemberId: p.receiverMemberId,
    giftStatus: 'PENDING',
    revealedAt: null,
    reassignedNotice: null,
    updatedAtLabel: null,
  }));

  return {
    ...state,
    group: { ...state.group, status: 'DRAWN' },
    assignments,
  };
}

export function repairDemoDropout(
  state: DemoState,
  droppedMemberId: string,
  force = false
): { nextState: DemoState; affectedCount: number; strategy: string } {
  const records: AssignmentRecord[] = state.assignments.map((a) => ({
    giverMemberId: a.giverMemberId,
    receiverMemberId: a.receiverMemberId,
    giftStatus: a.giftStatus,
  }));

  const res = repairDropoutChain(
    records,
    droppedMemberId,
    state.members.map((m) => ({
      memberId: m.id,
      isActive: m.isActive,
      householdTag: m.householdTag,
      lastYearTargetMemberId: m.lastYearTargetMemberId,
    })),
    state.exclusions.map((e) => ({
      fromMemberId: e.fromMemberId,
      toMemberId: e.toMemberId,
      isDirected: e.isDirected,
    })),
    { force }
  );

  const updatedMap = new Map(res.updated.map((u) => [u.giverMemberId, u.receiverMemberId]));
  const droppedUserId = state.members.find((m) => m.id === droppedMemberId)?.userId;
  const affectedUserIds = new Set(
    res.affectedGivers.map((gid) => state.members.find((m) => m.id === gid)?.userId).filter(Boolean)
  );
  const nowLabel = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const assignments = state.assignments
    .filter((a) => a.giverMemberId !== droppedMemberId)
    .map((a) => {
      const nextTarget = updatedMap.get(a.giverMemberId);
      if (!nextTarget) return a;
      return {
        ...a,
        receiverMemberId: nextTarget,
        giftStatus: 'PENDING' as GiftStatus,
        revealedAt: null,
        reassignedNotice:
          a.giftStatus === 'ORDERED'
            ? 'Your previous recipient left the exchange (please cancel prior order if possible). Here is your new match!'
            : 'Your previous recipient left the exchange. Here is your updated match!',
        updatedAtLabel: nowLabel,
      };
    });

  const members = state.members.map((m) =>
    m.id === droppedMemberId ? { ...m, isActive: false } : m
  );

  const qaMessages = state.qaMessages.map((msg) => {
    if (msg.viewerUserId === droppedUserId) return { ...msg, isArchived: true };
    if (affectedUserIds.has(msg.viewerUserId) && msg.perspective === 'TO_RECIPIENT') {
      return { ...msg, isArchived: true };
    }
    return msg;
  });

  return {
    nextState: {
      ...state,
      members,
      assignments,
      qaMessages,
    },
    affectedCount: res.affectedGivers.length,
    strategy: res.strategy,
  };
}

export function getDemoMatchDetails(state: DemoState): MatchDetailsView | null {
  const assignment = state.assignments.find((a) => a.giverUserId === state.currentUserId);
  if (!assignment) return null;

  const receiver = state.members.find((m) => m.id === assignment.receiverMemberId);
  if (!receiver) return null;

  const secret = state.secrets[receiver.userId];
  const wishlistItems = state.wishlists
    .filter((w) => w.memberId === receiver.id)
    .map((w) => ({
      id: w.id,
      title: w.title,
      priceInr: w.priceInr,
      note: w.note ?? null,
      url: w.url ?? null,
    }));

  return {
    assignmentId: assignment.id,
    receiverMemberId: receiver.id,
    displayName: receiver.displayName,
    city: receiver.city,
    pinCode: secret?.pinCode ?? null,
    fullAddress: secret?.fullAddress ?? null,
    maskedAddress: maskAddress(receiver.city, secret?.pinCode),
    giftStatus: assignment.giftStatus,
    revealedAt: assignment.revealedAt,
    reassignedNotice: assignment.reassignedNotice,
    updatedAtLabel: assignment.updatedAtLabel,
    wishlistItems,
  };
}

export function appendDemoQaMessage(
  state: DemoState,
  perspective: QaPerspective,
  body: string,
  options?: {
    kind?: QaMessageKind;
    vibeTag?: SantaVibeId;
    meta?: QaMessageMeta | null;
  }
): DemoState {
  const currentMember = state.members.find((m) => m.userId === state.currentUserId);
  if (!currentMember) return state;

  let peerUserId: string | undefined;
  let peerPerspective: QaPerspective;
  let peerRole: 'SANTA' | 'RECIPIENT';

  if (perspective === 'TO_RECIPIENT') {
    const out = state.assignments.find((a) => a.giverUserId === state.currentUserId);
    peerUserId = state.members.find((m) => m.id === out?.receiverMemberId)?.userId;
    peerPerspective = 'FROM_SANTA';
    peerRole = 'SANTA';
  } else {
    const inc = state.assignments.find((a) => a.receiverMemberId === currentMember.id);
    peerUserId = inc?.giverUserId;
    peerPerspective = 'TO_RECIPIENT';
    peerRole = 'RECIPIENT';
  }

  if (!peerUserId) return state;
  const stamp = Date.now();
  const createdAt = new Date(stamp).toISOString();
  const kind: QaMessageKind = options?.kind ?? 'TEXT';
  const vibeTag: SantaVibeId = options?.vibeTag ?? 'CLASSIC';
  const pairKey = kind === 'BLUFF' ? `pair-${stamp}` : null;

  const nextBluffSecrets = { ...state.bluffSecrets };
  let myMeta: QaMessageMeta | null = options?.meta ?? null;
  let theirMeta: QaMessageMeta | null = options?.meta ?? null;

  if (kind === 'BLUFF' && options?.meta?.options && typeof options.meta.lieIndex === 'number') {
    if (pairKey) nextBluffSecrets[pairKey] = options.meta.lieIndex;
    myMeta = { options: options.meta.options, lieIndex: options.meta.lieIndex };
    theirMeta = { options: options.meta.options };
  } else if (kind === 'CLUE') {
    myMeta = { wrapped: false, revealed: true };
    theirMeta = { wrapped: true, revealed: false };
  }

  const mine: DemoQaMessage = {
    id: `qa-me-${stamp}`,
    groupId: state.group.id,
    viewerUserId: state.currentUserId,
    perspective,
    senderRole: 'ME',
    kind,
    vibeTag,
    pairKey,
    meta: myMeta,
    body,
    isRead: true,
    isArchived: false,
    createdAt,
  };

  const theirs: DemoQaMessage = {
    id: `qa-peer-${stamp}`,
    groupId: state.group.id,
    viewerUserId: peerUserId,
    perspective: peerPerspective,
    senderRole: peerRole,
    kind,
    vibeTag,
    pairKey,
    meta: theirMeta,
    body,
    isRead: false,
    isArchived: false,
    createdAt,
  };

  return {
    ...state,
    bluffSecrets: nextBluffSecrets,
    qaMessages: [...state.qaMessages, mine, theirs],
  };
}

export function guessDemoQaBluff(
  state: DemoState,
  messageId: string,
  guessedIndex: number
): { nextState: DemoState; wasCorrect: boolean } {
  const target = state.qaMessages.find((m) => m.id === messageId);
  if (!target || !target.pairKey) {
    return { nextState: state, wasCorrect: false };
  }
  const lieIndex = state.bluffSecrets[target.pairKey];
  if (typeof lieIndex !== 'number') {
    return { nextState: state, wasCorrect: false };
  }
  const wasCorrect = guessedIndex === lieIndex;
  const qaMessages = state.qaMessages.map((m) => {
    if (m.pairKey !== target.pairKey) return m;
    return {
      ...m,
      isRead: m.id === messageId ? true : m.isRead,
      meta: {
        ...(m.meta ?? {}),
        lieIndex,
        guessedIndex,
        wasCorrect,
      },
    };
  });
  return {
    nextState: { ...state, qaMessages },
    wasCorrect,
  };
}

export function getDemoGroupPulse(state: DemoState): GroupPulseView | null {
  if (state.group.status === 'OPEN' || state.assignments.length === 0) return null;
  const currentMember = state.members.find((m) => m.userId === state.currentUserId);
  let pendingCount = 0;
  let orderedCount = 0;
  let shippedCount = 0;
  let deliveredCount = 0;
  let incomingGiftStatus: GiftStatus | null = null;

  for (const a of state.assignments) {
    if (a.giftStatus === 'ORDERED') orderedCount++;
    else if (a.giftStatus === 'SHIPPED') shippedCount++;
    else if (a.giftStatus === 'DELIVERED') deliveredCount++;
    else pendingCount++;

    if (currentMember && a.receiverMemberId === currentMember.id) {
      incomingGiftStatus = a.giftStatus;
    }
  }

  return {
    totalCount: state.assignments.length,
    pendingCount,
    orderedCount,
    shippedCount,
    deliveredCount,
    incomingGiftStatus,
  };
}

export function getDemoExchangeReveal(state: DemoState): RevealPairView[] {
  if (state.group.status !== 'COMPLETED') return [];
  const nameById = new Map(state.members.map((m) => [m.id, m.displayName]));
  return state.assignments.map((a) => ({
    giverMemberId: a.giverMemberId,
    giverName: nameById.get(a.giverMemberId) ?? 'Friend',
    receiverMemberId: a.receiverMemberId,
    receiverName: nameById.get(a.receiverMemberId) ?? 'Friend',
    giftStatus: a.giftStatus,
  }));
}
