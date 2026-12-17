export type GiftStatus = 'PENDING' | 'ORDERED' | 'SHIPPED' | 'DELIVERED';

export interface SolverMember {
  memberId: string;
  isActive?: boolean;
  householdTag?: string | null;
  lastYearTargetMemberId?: string | null;
}

export interface ExclusionEdge {
  fromMemberId: string;
  toMemberId: string;
  isDirected?: boolean;
}

export interface AssignmentPair {
  giverMemberId: string;
  receiverMemberId: string;
}

export interface AssignmentRecord extends AssignmentPair {
  giftStatus: GiftStatus;
}

export interface DropoutRepairResult {
  updated: AssignmentPair[];
  removedGiver: string;
  affectedGivers: string[];
  strategy: 'DIRECT_SPLICE' | 'STATUS_AWARE_SWAP';
  previousIncomingStatus: GiftStatus;
}

const STATUS_PRIORITY: Record<GiftStatus, number> = {
  PENDING: 0,
  ORDERED: 1,
  SHIPPED: 2,
  DELIVERED: 3,
};

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeTag(tag?: string | null): string | null {
  const trimmed = tag?.trim().toLowerCase();
  return trimmed ? trimmed : null;
}

/**
 * Builds the directed candidate pool per active member after filtering
 * self-assignments, explicit pairs (symmetric or directed), shared household tags,
 * and last-year target edges.
 */
export function buildCandidatePools(
  members: readonly SolverMember[],
  exclusions: readonly ExclusionEdge[]
): { activeIds: string[]; pools: Map<string, string[]> } {
  const activeMembers = members.filter((m) => m.isActive !== false);
  const activeIds = activeMembers.map((m) => m.memberId);
  const activeSet = new Set(activeIds);

  const blocked = new Set<string>();
  for (const ex of exclusions) {
    if (!activeSet.has(ex.fromMemberId) || !activeSet.has(ex.toMemberId)) continue;
    blocked.add(`${ex.fromMemberId}->${ex.toMemberId}`);
    if (!ex.isDirected) {
      blocked.add(`${ex.toMemberId}->${ex.fromMemberId}`);
    }
  }

  for (let i = 0; i < activeMembers.length; i++) {
    const u = activeMembers[i];
    if (u.lastYearTargetMemberId && activeSet.has(u.lastYearTargetMemberId)) {
      blocked.add(`${u.memberId}->${u.lastYearTargetMemberId}`);
    }
    const tagU = normalizeTag(u.householdTag);
    if (!tagU) continue;
    for (let j = i + 1; j < activeMembers.length; j++) {
      const v = activeMembers[j];
      if (normalizeTag(v.householdTag) === tagU) {
        blocked.add(`${u.memberId}->${v.memberId}`);
        blocked.add(`${v.memberId}->${u.memberId}`);
      }
    }
  }

  const pools = new Map<string, string[]>();
  for (const uId of activeIds) {
    const opts = activeIds.filter((vId) => vId !== uId && !blocked.has(`${uId}->${vId}`));
    pools.set(uId, opts);
  }

  return { activeIds, pools };
}

/**
 * Fast Kuhn's bipartite matching check to detect impossible constraint graphs
 * (e.g., Hall's Marriage Condition failures) before backtracking.
 */
function hasPerfectBipartiteMatching(
  activeIds: readonly string[],
  pools: ReadonlyMap<string, readonly string[]>
): boolean {
  const matchedGiverForReceiver = new Map<string, string>();

  function dfs(giver: string, visitedReceivers: Set<string>): boolean {
    for (const receiver of pools.get(giver) ?? []) {
      if (visitedReceivers.has(receiver)) continue;
      visitedReceivers.add(receiver);
      const currentOwner = matchedGiverForReceiver.get(receiver);
      if (!currentOwner || dfs(currentOwner, visitedReceivers)) {
        matchedGiverForReceiver.set(receiver, giver);
        return true;
      }
    }
    return false;
  }

  for (const giver of activeIds) {
    if (!dfs(giver, new Set())) {
      return false;
    }
  }
  return true;
}

/**
 * Solves a Secret Santa matching using bipartite feasibility pruning +
 * randomized MRV (Minimum Remaining Values) backtracking.
 * When >= 3 members participate, prefers avoiding 2-cycles (A <-> B) first,
 * falling back to allowing them if constraints require it.
 */
export function solveConstrainedDraw(
  members: readonly SolverMember[],
  exclusions: readonly ExclusionEdge[]
): AssignmentPair[] {
  const { activeIds, pools } = buildCandidatePools(members, exclusions);
  if (activeIds.length < 2) {
    throw new Error('NEED_AT_LEAST_TWO_MEMBERS');
  }

  for (const id of activeIds) {
    if ((pools.get(id)?.length ?? 0) === 0) {
      throw new Error(`IMPOSSIBLE_EXCLUSIONS: No valid match available for ${id}`);
    }
  }

  if (!hasPerfectBipartiteMatching(activeIds, pools)) {
    throw new Error('IMPOSSIBLE_EXCLUSIONS: Constraint graph has no valid Secret Santa matching.');
  }

  const runSearch = (forbidTwoCycles: boolean): AssignmentPair[] | null => {
    const assigned = new Map<string, string>();
    const usedReceivers = new Set<string>();
    let steps = 0;
    const MAX_STEPS = 100_000;

    const backtrack = (): boolean => {
      if (assigned.size === activeIds.length) return true;
      if (++steps > MAX_STEPS) return false;

      let bestGiver: string | null = null;
      let bestOptions: string[] = [];

      for (const g of activeIds) {
        if (assigned.has(g)) continue;
        const remaining = (pools.get(g) ?? []).filter((r) => {
          if (usedReceivers.has(r)) return false;
          if (forbidTwoCycles && assigned.get(r) === g) return false;
          return true;
        });
        if (remaining.length === 0) return false;
        if (bestGiver === null || remaining.length < bestOptions.length) {
          bestGiver = g;
          bestOptions = remaining;
        }
      }

      if (!bestGiver) return false;

      for (const receiver of shuffle(bestOptions)) {
        assigned.set(bestGiver, receiver);
        usedReceivers.add(receiver);
        if (backtrack()) return true;
        usedReceivers.delete(receiver);
        assigned.delete(bestGiver);
      }
      return false;
    };

    if (!backtrack()) return null;
    return Array.from(assigned.entries()).map(([giverMemberId, receiverMemberId]) => ({
      giverMemberId,
      receiverMemberId,
    }));
  };

  if (activeIds.length >= 3) {
    const noTwoCycle = runSearch(true);
    if (noTwoCycle) return noTwoCycle;
  }

  const fallback = runSearch(false);
  if (!fallback) {
    throw new Error('IMPOSSIBLE_EXCLUSIONS: Constraint graph has no valid Secret Santa matching.');
  }
  return fallback;
}

/**
 * Performs zero-leak late dropout repair when `droppedMemberId` exits (A -> B -> C):
 * - Tier 0: Guards against silently reassigning a SHIPPED/DELIVERED incoming gift unless `force` is true.
 * - Tier 1: Direct splice A -> C when allowed by A's candidate pool (1 giver touched).
 * - Tier 2: Status-aware single swap A -> D, X -> C preferring PENDING givers over ORDERED
 *           and never disturbing SHIPPED/DELIVERED givers unless `force` is true.
 * - Tier 3: Throws REPAIR_REQUIRES_REDRAW if no single swap satisfies constraints.
 */
export function repairDropoutChain(
  assignments: readonly AssignmentRecord[],
  droppedMemberId: string,
  members: readonly SolverMember[],
  exclusions: readonly ExclusionEdge[],
  options?: { force?: boolean }
): DropoutRepairResult {
  const incoming = assignments.find((a) => a.receiverMemberId === droppedMemberId);
  const outgoing = assignments.find((a) => a.giverMemberId === droppedMemberId);

  if (!incoming || !outgoing) {
    throw new Error('DROPPED_MEMBER_NOT_IN_DRAW');
  }

  const remainingMembers = members.filter(
    (m) => m.memberId !== droppedMemberId && m.isActive !== false
  );
  if (remainingMembers.length < 2) {
    throw new Error('REPAIR_REQUIRES_REDRAW: Fewer than two active members remain.');
  }

  if (
    !options?.force &&
    (incoming.giftStatus === 'SHIPPED' || incoming.giftStatus === 'DELIVERED')
  ) {
    throw new Error('DROPOUT_GIFT_ALREADY_SHIPPED');
  }

  const { pools } = buildCandidatePools(remainingMembers, exclusions);
  const isAllowed = (g: string, r: string) => (pools.get(g) ?? []).includes(r);

  const A = incoming.giverMemberId;
  const C = outgoing.receiverMemberId;

  // Tier 1: Direct splice A -> C
  if (isAllowed(A, C)) {
    return {
      updated: [{ giverMemberId: A, receiverMemberId: C }],
      removedGiver: droppedMemberId,
      affectedGivers: [A],
      strategy: 'DIRECT_SPLICE',
      previousIncomingStatus: incoming.giftStatus,
    };
  }

  // Tier 2: Status-aware local swap with one active giver X -> D
  const validCandidates = shuffle(assignments)
    .filter((candidate) => {
      const X = candidate.giverMemberId;
      const D = candidate.receiverMemberId;
      if (X === A || X === droppedMemberId) return false;
      if (
        !options?.force &&
        (candidate.giftStatus === 'SHIPPED' || candidate.giftStatus === 'DELIVERED')
      ) {
        return false;
      }
      return isAllowed(A, D) && isAllowed(X, C);
    })
    .sort((a, b) => STATUS_PRIORITY[a.giftStatus] - STATUS_PRIORITY[b.giftStatus]);

  if (validCandidates.length > 0) {
    const chosen = validCandidates[0];
    return {
      updated: [
        { giverMemberId: A, receiverMemberId: chosen.receiverMemberId },
        { giverMemberId: chosen.giverMemberId, receiverMemberId: C },
      ],
      removedGiver: droppedMemberId,
      affectedGivers: [A, chosen.giverMemberId],
      strategy: 'STATUS_AWARE_SWAP',
      previousIncomingStatus: incoming.giftStatus,
    };
  }

  throw new Error('REPAIR_REQUIRES_REDRAW: No single-swap repair satisfies exclusions.');
}
