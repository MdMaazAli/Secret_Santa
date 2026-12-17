import { describe, expect, it } from 'vitest';
import {
  buildCandidatePools,
  repairDropoutChain,
  solveConstrainedDraw,
  type AssignmentRecord,
  type ExclusionEdge,
  type SolverMember,
} from './solver';

function assertValidMatching(
  pairs: { giverMemberId: string; receiverMemberId: string }[],
  expectedMemberIds: string[],
  members: SolverMember[],
  exclusions: ExclusionEdge[]
) {
  const { pools } = buildCandidatePools(members, exclusions);
  expect(pairs).toHaveLength(expectedMemberIds.length);
  const givers = new Set(pairs.map((p) => p.giverMemberId));
  const receivers = new Set(pairs.map((p) => p.receiverMemberId));
  expect(givers).toEqual(new Set(expectedMemberIds));
  expect(receivers).toEqual(new Set(expectedMemberIds));
  for (const p of pairs) {
    expect(p.giverMemberId).not.toBe(p.receiverMemberId);
    expect(pools.get(p.giverMemberId)).toContain(p.receiverMemberId);
  }
}

describe('solveConstrainedDraw', () => {
  it('solves 10-node graph with symmetric household/couple/family and directed lastYear exclusions', () => {
    const members: SolverMember[] = [
      { memberId: '1', householdTag: 'H1', lastYearTargetMemberId: '3' },
      { memberId: '2', householdTag: 'H1' },
      { memberId: '3', householdTag: 'C2' },
      { memberId: '4', householdTag: 'C2', lastYearTargetMemberId: '10' },
      { memberId: '5', householdTag: 'A1', lastYearTargetMemberId: '2' },
      { memberId: '6', householdTag: 'A1' },
      { memberId: '7', householdTag: 'F1' },
      { memberId: '8', householdTag: 'F1' },
      { memberId: '9', lastYearTargetMemberId: '6' },
      { memberId: '10' },
    ];
    const exclusions: ExclusionEdge[] = [
      { fromMemberId: '2', toMemberId: '9' },
      { fromMemberId: '1', toMemberId: '5' },
      { fromMemberId: '1', toMemberId: '7' },
    ];

    const pairs = solveConstrainedDraw(members, exclusions);
    assertValidMatching(
      pairs,
      members.map((m) => m.memberId),
      members,
      exclusions
    );
  });

  it('ignores inactive members when solving the draw', () => {
    const members: SolverMember[] = [
      { memberId: 'u1', isActive: true },
      { memberId: 'u2', isActive: true },
      { memberId: 'u3', isActive: true },
      { memberId: 'u4', isActive: false },
    ];
    const pairs = solveConstrainedDraw(members, []);
    assertValidMatching(pairs, ['u1', 'u2', 'u3'], members, []);
  });

  it('detects impossible Hall-condition exclusions immediately', () => {
    // u1, u2, u3 can ONLY give to u4 (3 givers competing for 1 receiver)
    const members: SolverMember[] = [
      { memberId: 'u1', householdTag: 'T1' },
      { memberId: 'u2', householdTag: 'T1' },
      { memberId: 'u3', householdTag: 'T1' },
      { memberId: 'u4' },
    ];
    expect(() => solveConstrainedDraw(members, [])).toThrow(/IMPOSSIBLE_EXCLUSIONS/);
  });

  it('respects directed exclusions only in one direction', () => {
    const members: SolverMember[] = [
      { memberId: 'a', lastYearTargetMemberId: 'b' },
      { memberId: 'b' },
    ];
    // For 2 members, a->b is blocked, so no valid draw exists!
    expect(() => solveConstrainedDraw(members, [])).toThrow(/IMPOSSIBLE_EXCLUSIONS/);

    // With 3 members, b->a is allowed while a->b is forbidden -> unique valid 3-cycle a->c->b->a
    const three: SolverMember[] = [
      { memberId: 'a', lastYearTargetMemberId: 'b' },
      { memberId: 'b', lastYearTargetMemberId: 'c' },
      { memberId: 'c', lastYearTargetMemberId: 'a' },
    ];
    const pairs = solveConstrainedDraw(three, []);
    expect(pairs).toEqual(
      expect.arrayContaining([
        { giverMemberId: 'a', receiverMemberId: 'c' },
        { giverMemberId: 'c', receiverMemberId: 'b' },
        { giverMemberId: 'b', receiverMemberId: 'a' },
      ])
    );
  });
});

describe('repairDropoutChain', () => {
  const members: SolverMember[] = [
    { memberId: 'Aarav', householdTag: 'H1' },
    { memberId: 'Priya', householdTag: 'H1' },
    { memberId: 'Rohan' },
    { memberId: 'Ananya' },
    { memberId: 'Kabir' },
    { memberId: 'Meera' },
  ];
  const exclusions: ExclusionEdge[] = [{ fromMemberId: 'Rohan', toMemberId: 'Ananya' }];

  const baseAssignments: AssignmentRecord[] = [
    { giverMemberId: 'Aarav', receiverMemberId: 'Rohan', giftStatus: 'SHIPPED' },
    { giverMemberId: 'Rohan', receiverMemberId: 'Kabir', giftStatus: 'ORDERED' },
    { giverMemberId: 'Kabir', receiverMemberId: 'Meera', giftStatus: 'PENDING' },
    { giverMemberId: 'Meera', receiverMemberId: 'Priya', giftStatus: 'PENDING' },
    { giverMemberId: 'Priya', receiverMemberId: 'Ananya', giftStatus: 'PENDING' },
    { giverMemberId: 'Ananya', receiverMemberId: 'Aarav', giftStatus: 'ORDERED' },
  ];

  it('performs direct splice when allowed (1 giver touched)', () => {
    const res = repairDropoutChain(baseAssignments, 'Meera', members, exclusions);
    expect(res.strategy).toBe('DIRECT_SPLICE');
    expect(res.affectedGivers).toEqual(['Kabir']);
    expect(res.updated).toEqual([{ giverMemberId: 'Kabir', receiverMemberId: 'Priya' }]);
  });

  it('uses status-aware swap preferring PENDING over ORDERED when direct splice is blocked', () => {
    // Ananya drops: Priya -> Ananya -> Aarav, but Priya<->Aarav share H1!
    // Swap choices for Priya->D and X->Aarav:
    // Rohan->Kabir (ORDERED) vs Kabir->Meera (PENDING). Must choose Kabir!
    const res = repairDropoutChain(baseAssignments, 'Ananya', members, exclusions);
    expect(res.strategy).toBe('STATUS_AWARE_SWAP');
    expect(res.affectedGivers).toEqual(['Priya', 'Kabir']);
    expect(res.updated).toEqual([
      { giverMemberId: 'Priya', receiverMemberId: 'Meera' },
      { giverMemberId: 'Kabir', receiverMemberId: 'Aarav' },
    ]);
  });

  it('blocks auto-dropout when incoming gift is already SHIPPED unless force=true', () => {
    expect(() => repairDropoutChain(baseAssignments, 'Rohan', members, exclusions)).toThrow(
      /DROPOUT_GIFT_ALREADY_SHIPPED/
    );

    const forced = repairDropoutChain(baseAssignments, 'Rohan', members, exclusions, {
      force: true,
    });
    expect(forced.strategy).toBe('DIRECT_SPLICE');
    expect(forced.updated).toEqual([{ giverMemberId: 'Aarav', receiverMemberId: 'Kabir' }]);
  });
});
