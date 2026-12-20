'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchUserAttributes, getCurrentUser, signOut } from 'aws-amplify/auth';
import { useAmplifyRuntime } from '@/app/providers';
import { getAmplifyClient, getAmplifyErrorMessage } from '@/lib/amplify-client';
import type { Schema } from '@/amplify/data/resource';
import {
  appendDemoQaMessage,
  createInitialDemoState,
  getDemoExchangeReveal,
  getDemoGroupPulse,
  getDemoMatchDetails,
  guessDemoQaBluff,
  repairDemoDropout,
  runDemoDraw,
  type DemoState,
} from '@/lib/demo-data';
import {
  parseIcebreakersJson,
  parseQaMetaJson,
  sortQaMessagesChronologically,
} from '@/lib/game-prompts';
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
  TabId,
  WishlistItemView,
} from '@/lib/types';
import { useAmbient } from './layout/AmbientCanvases';
import { Header, type UserGroupSummary } from './layout/Header';
import { FloatingDock } from './layout/NavBars';
import { OnboardingGate } from './OnboardingGate';
import { LeftCozyWindow } from './desktop/LeftCozyWindow';
import { RightFilesWindow } from './desktop/RightFilesWindow';
import { SantaSleighStage } from './desktop/SantaSleighStage';
import { CornerFestiveAmbience } from './desktop/CornerFestiveAmbience';
import {
  InviteModal,
  ResetOrSignOutModal,
  SettingsModal,
  WishlistModal,
} from './modals/AppModals';

function mapGroupItem(g: Schema['Group']['type']): {
  group: GroupView;
  memberUserIds: string[];
} {
  return {
    memberUserIds: (g.memberUserIds ?? []).filter((x): x is string => Boolean(x)),
    group: {
      id: g.id,
      name: g.name,
      inviteCode: g.inviteCode,
      budgetInr: g.budgetInr ?? 1000,
      exchangeDate: g.exchangeDate ?? '2026-12-24',
      hostUserId: g.hostUserId,
      status: (g.status ?? 'OPEN') as GroupView['status'],
    },
  };
}

function mapMemberItems(items: Schema['Member']['type'][]): MemberView[] {
  return items.map((m) => ({
    id: m.id,
    groupId: m.groupId,
    userId: m.userId,
    displayName: m.displayName,
    city: m.city,
    householdTag: m.householdTag ?? null,
    lastYearTargetMemberId: m.lastYearTargetMemberId ?? null,
    role: (m.role ?? 'MEMBER') as MemberView['role'],
    isActive: m.isActive ?? true,
    wishlistCount: m.wishlistCount ?? 0,
    icebreakers: parseIcebreakersJson(m.icebreakersJson),
  }));
}

function mapSecretItem(
  items: Schema['MemberSecret']['type'][],
  userId: string
): MemberSecretView | null {
  const s = items.find((item) => item.userId === userId) ?? items[0];
  if (!s) return null;
  return {
    id: s.id,
    email: s.email,
    pinCode: s.pinCode ?? null,
    fullAddress: s.fullAddress ?? null,
  };
}

function mapExclusionItems(items: Schema['Exclusion']['type'][]): ExclusionView[] {
  return items.map((ex) => ({
    id: ex.id,
    groupId: ex.groupId,
    fromMemberId: ex.fromMemberId,
    toMemberId: ex.toMemberId,
    isDirected: ex.isDirected ?? false,
    reason: ex.reason ?? null,
  }));
}

function mapWishlistItems(
  items: Schema['WishlistItem']['type'][],
  userId: string
): WishlistItemView[] {
  return items
    .filter((w) => w.userId === userId)
    .map((w) => ({
      id: w.id,
      groupId: w.groupId,
      memberId: w.memberId,
      userId: w.userId,
      title: w.title,
      priceInr: w.priceInr,
      note: w.note ?? null,
      url: w.url ?? null,
    }));
}

function mapQaItems(
  items: Schema['QaMessage']['type'][],
  userId: string
): QaMessageView[] {
  const mapped = items
    .filter((q) => q.viewerUserId === userId)
    .map((q) => ({
      id: q.id,
      groupId: q.groupId,
      perspective: (q.perspective ?? 'FROM_SANTA') as QaPerspective,
      senderRole: (q.senderRole ?? 'SANTA') as QaMessageView['senderRole'],
      kind: (q.kind ?? 'TEXT') as QaMessageKind,
      vibeTag: (q.vibeTag ?? 'CLASSIC') as SantaVibeId,
      pairKey: q.pairKey ?? null,
      meta: parseQaMetaJson(q.metaJson),
      body: q.body,
      isRead: q.isRead ?? false,
      isArchived: q.isArchived ?? false,
      createdAt: q.createdAt,
    }));
  return sortQaMessagesChronologically(mapped);
}

async function fetchAllPages<T>(
  fetchPage: (nextToken?: string | null) => Promise<{
    data?: T[] | null;
    nextToken?: string | null;
  }>
): Promise<T[]> {
  const items: T[] = [];
  let token: string | null | undefined = undefined;
  do {
    const res = await fetchPage(token);
    if (res.data) items.push(...res.data);
    token = res.nextToken;
  } while (token);
  return items;
}

export function SecretSantaApp() {
  const { hasAmplifyOutputs } = useAmplifyRuntime();
  const { showToast } = useAmbient();

  const [activeTab, setActiveTab] = useState<TabId>('lobby');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [authChecked, setAuthChecked] = useState(!hasAmplifyOutputs);
  const [cognitoSub, setCognitoSub] = useState<string | null>(null);
  const [cognitoEmail, setCognitoEmail] = useState<string>('');
  const [forceDemoMode, setForceDemoMode] = useState(false);

  const [liveGroupId, setLiveGroupId] = useState<string | null>(null);
  const [liveGroups, setLiveGroups] = useState<UserGroupSummary[]>([]);
  const [groupGateMode, setGroupGateMode] = useState<'create' | 'join' | null>(null);
  const [liveGroup, setLiveGroup] = useState<GroupView | null>(null);
  const [liveMemberUserIds, setLiveMemberUserIds] = useState<string[]>([]);
  const [liveMembers, setLiveMembers] = useState<MemberView[]>([]);
  const [liveSecret, setLiveSecret] = useState<MemberSecretView | null>(null);
  const [liveExclusions, setLiveExclusions] = useState<ExclusionView[]>([]);
  const [liveWishlist, setLiveWishlist] = useState<WishlistItemView[]>([]);
  const [liveQa, setLiveQa] = useState<QaMessageView[]>([]);
  const [liveMatch, setLiveMatch] = useState<MatchDetailsView | null>(null);
  const [livePulse, setLivePulse] = useState<GroupPulseView | null>(null);
  const [liveReveal, setLiveReveal] = useState<RevealPairView[]>([]);
  const [loadingMatch, setLoadingMatch] = useState(false);

  const [demoState, setDemoState] = useState<DemoState>(() => createInitialDemoState());
  const inFlightMatchRef = useRef<{ groupId: string; promise: Promise<void> } | null>(null);
  const lastAssignmentSigRef = useRef<string | null>(null);
  const lastGroupStatusRef = useRef<string | null>(null);

  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const isDemoMode = !hasAmplifyOutputs || forceDemoMode;

  useEffect(() => {
    if (!hasAmplifyOutputs) return;
    let cancelled = false;
    (async () => {
      try {
        const user = await getCurrentUser();
        const attrs = await fetchUserAttributes().catch(() => ({} as Record<string, string>));
        if (cancelled) return;
        setCognitoSub(user.userId);
        setCognitoEmail(attrs.email ?? user.signInDetails?.loginId ?? '');
      } catch {
        if (!cancelled) setCognitoSub(null);
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasAmplifyOutputs]);

  const loadLiveMemberships = useCallback(async (userId: string) => {
    const client = getAmplifyClient();
    const items = await fetchAllPages((nextToken) =>
      client.models.Member.list({
        filter: { userId: { eq: userId } },
        nextToken,
      })
    );
    if (items.length === 0) {
      setLiveGroups([]);
      return [] as UserGroupSummary[];
    }
    const groupResults = await Promise.allSettled(
      items.map((m) => client.models.Group.get({ id: m.groupId }))
    );
    const summaries: UserGroupSummary[] = items.map((m, idx) => {
      const res = groupResults[idx];
      const gName =
        res.status === 'fulfilled' && res.value.data?.name ? res.value.data.name : 'Gift Exchange';
      return {
        groupId: m.groupId,
        groupName: gName,
        role: m.role ?? 'MEMBER',
      };
    });
    setLiveGroups(summaries);
    return summaries;
  }, []);

  useEffect(() => {
    if (isDemoMode || !cognitoSub) return;
    let cancelled = false;
    (async () => {
      try {
        const summaries = await loadLiveMemberships(cognitoSub);
        if (!cancelled && summaries[0]) {
          setLiveGroupId((prev) => prev ?? summaries[0].groupId);
        }
      } catch (err) {
        console.warn('Failed loading membership:', getAmplifyErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, cognitoSub, loadLiveMemberships]);

  const refreshLiveMatch = useCallback(async (groupId: string) => {
    if (inFlightMatchRef.current?.groupId === groupId) {
      return inFlightMatchRef.current.promise;
    }

    const promise = (async () => {
      setLoadingMatch(true);
      try {
        const client = getAmplifyClient();
        const { data, errors } = await client.queries.getMyMatchDetails({ groupId });
        if (errors?.length) {
          throw new Error(errors.map((e) => e.message).join('; '));
        }
        if (data?.ok && data.assignmentId && data.receiverMemberId && data.displayName && data.city) {
          setLiveMatch({
            assignmentId: data.assignmentId,
            receiverMemberId: data.receiverMemberId,
            displayName: data.displayName,
            city: data.city,
            pinCode: data.pinCode ?? null,
            fullAddress: data.fullAddress ?? null,
            maskedAddress: data.maskedAddress ?? `••• •••••••, ${data.city}`,
            giftStatus: (data.giftStatus as GiftStatus) ?? 'PENDING',
            revealedAt: data.revealedAt ?? null,
            reassignedNotice: data.reassignedNotice ?? null,
            updatedAtLabel: data.updatedAtLabel ?? null,
            wishlistItems: (data.wishlistItems ?? [])
              .filter((w): w is NonNullable<typeof w> => Boolean(w))
              .map((w) => ({
                id: w.id,
                title: w.title,
                priceInr: w.priceInr,
                note: w.note ?? null,
                url: w.url ?? null,
              })),
          });
        } else {
          setLiveMatch(null);
        }
      } catch (err) {
        console.error('getMyMatchDetails error', err);
      } finally {
        setLoadingMatch(false);
        if (inFlightMatchRef.current?.groupId === groupId) {
          inFlightMatchRef.current = null;
        }
      }
    })();

    inFlightMatchRef.current = { groupId, promise };
    return promise;
  }, []);

  const refreshLivePulse = useCallback(async (groupId: string) => {
    try {
      const client = getAmplifyClient();
      const { data, errors } = await client.queries.getGroupPulse({ groupId });
      if (errors?.length || !data?.ok) return;
      setLivePulse({
        totalCount: data.totalCount,
        pendingCount: data.pendingCount,
        orderedCount: data.orderedCount,
        shippedCount: data.shippedCount,
        deliveredCount: data.deliveredCount,
        incomingGiftStatus: (data.incomingGiftStatus as GiftStatus | null) ?? null,
      });
    } catch (err) {
      console.warn('getGroupPulse error', getAmplifyErrorMessage(err));
    }
  }, []);

  const refreshLiveReveal = useCallback(async (groupId: string) => {
    try {
      const client = getAmplifyClient();
      const { data, errors } = await client.queries.getExchangeReveal({ groupId });
      if (errors?.length || !data?.ok) return;
      const pairs = (data.pairs ?? [])
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => ({
          giverMemberId: p.giverMemberId,
          giverName: p.giverName,
          receiverMemberId: p.receiverMemberId,
          receiverName: p.receiverName,
          giftStatus: (p.giftStatus as GiftStatus) ?? 'PENDING',
        }));
      setLiveReveal(pairs);
    } catch (err) {
      console.warn('getExchangeReveal error', getAmplifyErrorMessage(err));
    }
  }, []);

  const refreshLiveQa = useCallback(
    async (groupId: string) => {
      if (!cognitoSub) return;
      try {
        const client = getAmplifyClient();
        const items = await fetchAllPages((nextToken) =>
          client.models.QaMessage.listQaMessagesByGroup(
            { groupId },
            { limit: 500, nextToken }
          )
        );
        setLiveQa(mapQaItems(items, cognitoSub));
      } catch (err) {
        console.warn('Could not refresh Q&A messages:', getAmplifyErrorMessage(err));
      }
    },
    [cognitoSub]
  );

  const refreshLiveGroupData = useCallback(
    async (groupId: string) => {
      if (!cognitoSub) return;
      const client = getAmplifyClient();
      const [groupRes, membersRes, secretRes, exRes, wishRes, qaRes] = await Promise.allSettled([
        client.models.Group.get({ id: groupId }),
        fetchAllPages((nextToken) =>
          client.models.Member.listMembersByGroup({ groupId }, { nextToken })
        ),
        fetchAllPages((nextToken) =>
          client.models.MemberSecret.list({
            filter: { groupId: { eq: groupId } },
            nextToken,
          })
        ),
        fetchAllPages((nextToken) =>
          client.models.Exclusion.list({
            filter: { groupId: { eq: groupId } },
            nextToken,
          })
        ),
        fetchAllPages((nextToken) =>
          client.models.WishlistItem.list({
            filter: { groupId: { eq: groupId } },
            nextToken,
          })
        ),
        fetchAllPages((nextToken) =>
          client.models.QaMessage.listQaMessagesByGroup(
            { groupId },
            { limit: 500, nextToken }
          )
        ),
      ]);

      if (groupRes.status === 'fulfilled' && groupRes.value.data) {
        const mapped = mapGroupItem(groupRes.value.data);
        setLiveMemberUserIds(mapped.memberUserIds);
        setLiveGroup(mapped.group);
        lastGroupStatusRef.current = mapped.group.status;
        if (mapped.group.status === 'DRAWN') {
          void refreshLiveMatch(mapped.group.id);
          void refreshLivePulse(mapped.group.id);
          setLiveReveal([]);
        } else if (mapped.group.status === 'COMPLETED') {
          void refreshLiveMatch(mapped.group.id);
          void refreshLivePulse(mapped.group.id);
          void refreshLiveReveal(mapped.group.id);
        } else {
          lastAssignmentSigRef.current = null;
          setLiveMatch(null);
          setLivePulse(null);
          setLiveReveal([]);
        }
      }
      if (membersRes.status === 'fulfilled') {
        setLiveMembers(mapMemberItems(membersRes.value));
      }
      if (secretRes.status === 'fulfilled') {
        const mappedSecret = mapSecretItem(secretRes.value, cognitoSub);
        if (mappedSecret) setLiveSecret(mappedSecret);
      }
      if (exRes.status === 'fulfilled') {
        setLiveExclusions(mapExclusionItems(exRes.value));
      }
      if (wishRes.status === 'fulfilled') {
        setLiveWishlist(mapWishlistItems(wishRes.value, cognitoSub));
      }
      if (qaRes.status === 'fulfilled') {
        setLiveQa(mapQaItems(qaRes.value, cognitoSub));
      }
    },
    [cognitoSub, refreshLiveMatch, refreshLivePulse, refreshLiveReveal]
  );

  useEffect(() => {
    if (isDemoMode || !cognitoSub || !liveGroupId) return;
    lastGroupStatusRef.current = null;
    lastAssignmentSigRef.current = null;
    const client = getAmplifyClient();
    const onSubError = (label: string) => (err: unknown) => {
      console.warn(`Live sync warning (${label}):`, getAmplifyErrorMessage(err));
    };

    const bootstrapTimer = setTimeout(() => {
      void refreshLiveGroupData(liveGroupId);
    }, 0);

    const subGroup = client.models.Group.observeQuery({
      filter: { id: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        const g = items[0];
        if (!g) return;
        const mapped = mapGroupItem(g);
        const prevStatus = lastGroupStatusRef.current;
        lastGroupStatusRef.current = mapped.group.status;
        setLiveMemberUserIds(mapped.memberUserIds);
        setLiveGroup(mapped.group);
        if (mapped.group.status === 'DRAWN') {
          if (prevStatus !== 'DRAWN') {
            void refreshLiveMatch(mapped.group.id);
            void refreshLivePulse(mapped.group.id);
            setLiveReveal([]);
          }
        } else if (mapped.group.status === 'COMPLETED') {
          if (prevStatus !== 'COMPLETED') {
            void refreshLiveMatch(mapped.group.id);
            void refreshLivePulse(mapped.group.id);
            void refreshLiveReveal(mapped.group.id);
          }
        } else {
          lastAssignmentSigRef.current = null;
          setLiveMatch(null);
          setLivePulse(null);
          setLiveReveal([]);
        }
      },
      error: onSubError('Group'),
    });

    const subMembers = client.models.Member.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        setLiveMembers(mapMemberItems(items));
      },
      error: onSubError('Member'),
    });

    const subSecret = client.models.MemberSecret.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        const mappedSecret = mapSecretItem(items, cognitoSub);
        if (mappedSecret) setLiveSecret(mappedSecret);
      },
      error: onSubError('MemberSecret'),
    });

    const subExclusions = client.models.Exclusion.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        setLiveExclusions(mapExclusionItems(items));
      },
      error: onSubError('Exclusion'),
    });

    const subWishlist = client.models.WishlistItem.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        setLiveWishlist(mapWishlistItems(items, cognitoSub));
      },
      error: onSubError('WishlistItem'),
    });

    const subQa = client.models.QaMessage.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        setLiveQa(mapQaItems(items, cognitoSub));
      },
      error: onSubError('QaMessage'),
    });

    const subAssignment = client.models.Assignment.observeQuery({
      filter: { groupId: { eq: liveGroupId } },
    }).subscribe({
      next: ({ items }) => {
        const mine = items[0];
        if (mine) {
          const sig = `${mine.id}|${mine.receiverMemberId}|${mine.giftStatus ?? ''}|${mine.revealedAt ?? ''}|${mine.updatedAtLabel ?? ''}|${mine.reassignedNotice ?? ''}`;
          if (sig !== lastAssignmentSigRef.current) {
            lastAssignmentSigRef.current = sig;
            void refreshLiveMatch(liveGroupId);
          }
        } else {
          lastAssignmentSigRef.current = null;
          setLiveMatch(null);
        }
      },
      error: onSubError('Assignment'),
    });

    return () => {
      clearTimeout(bootstrapTimer);
      subGroup.unsubscribe();
      subMembers.unsubscribe();
      subSecret.unsubscribe();
      subExclusions.unsubscribe();
      subWishlist.unsubscribe();
      subQa.unsubscribe();
      subAssignment.unsubscribe();
    };
  }, [
    isDemoMode,
    cognitoSub,
    liveGroupId,
    refreshLiveGroupData,
    refreshLiveMatch,
    refreshLivePulse,
    refreshLiveReveal,
  ]);

  useEffect(() => {
    if (isDemoMode || !cognitoSub || !liveGroupId || activeTab !== 'qa') return;
    const syncTimer = setTimeout(() => {
      void refreshLiveQa(liveGroupId);
    }, 0);
    const onFocus = () => void refreshLiveQa(liveGroupId);
    window.addEventListener('focus', onFocus);
    return () => {
      clearTimeout(syncTimer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isDemoMode, cognitoSub, liveGroupId, activeTab, refreshLiveQa]);

  const group = isDemoMode ? demoState.group : liveGroup;
  const members = isDemoMode ? demoState.members : liveMembers;
  const exclusions = isDemoMode ? demoState.exclusions : liveExclusions;
  const activeCount = useMemo(() => members.filter((m) => m.isActive).length, [members]);

  const currentMember = useMemo(() => {
    const uid = isDemoMode ? demoState.currentUserId : cognitoSub;
    if (!uid) return null;
    return members.find((m) => m.userId === uid) ?? null;
  }, [isDemoMode, demoState.currentUserId, cognitoSub, members]);

  const currentSecret = useMemo(() => {
    if (isDemoMode) return demoState.secrets[demoState.currentUserId] ?? null;
    return liveSecret;
  }, [isDemoMode, demoState.secrets, demoState.currentUserId, liveSecret]);

  const myWishlist = useMemo(() => {
    if (isDemoMode) {
      return demoState.wishlists.filter((w) => w.userId === demoState.currentUserId);
    }
    return liveWishlist;
  }, [isDemoMode, demoState.wishlists, demoState.currentUserId, liveWishlist]);

  const myQaMessages = useMemo(() => {
    if (isDemoMode) {
      return demoState.qaMessages.filter((m) => m.viewerUserId === demoState.currentUserId);
    }
    return liveQa;
  }, [isDemoMode, demoState.qaMessages, demoState.currentUserId, liveQa]);

  const currentMatch = useMemo(() => {
    if (isDemoMode) {
      return demoState.group.status === 'DRAWN' || demoState.group.status === 'COMPLETED'
        ? getDemoMatchDetails(demoState)
        : null;
    }
    return liveMatch;
  }, [isDemoMode, demoState, liveMatch]);

  const currentPulse = useMemo(() => {
    if (isDemoMode) return getDemoGroupPulse(demoState);
    return livePulse;
  }, [isDemoMode, demoState, livePulse]);

  const currentReveal = useMemo(() => {
    if (isDemoMode) return getDemoExchangeReveal(demoState);
    return liveReveal;
  }, [isDemoMode, demoState, liveReveal]);

  const matchedMember = useMemo(() => {
    if (!currentMatch) return null;
    return members.find((m) => m.id === currentMatch.receiverMemberId) ?? null;
  }, [currentMatch, members]);

  const qaUnreadCount = useMemo(
    () => myQaMessages.filter((m) => !m.isArchived && !m.isRead && m.senderRole !== 'ME').length,
    [myQaMessages]
  );

  const handleUpdateBudget = async (budgetInr: number) => {
    if (isDemoMode) {
      setDemoState((s) => ({ ...s, group: { ...s.group, budgetInr } }));
      showToast(`Budget cap set to ₹${budgetInr.toLocaleString('en-IN')}`, 'success');
      return;
    }
    if (!group) return;
    try {
      const client = getAmplifyClient();
      const { errors } = await client.models.Group.update({ id: group.id, budgetInr });
      if (errors?.length) {
        showToast(getAmplifyErrorMessage({ errors }), 'error');
        return;
      }
      void refreshLiveGroupData(group.id);
      showToast(`Budget cap set to ₹${budgetInr.toLocaleString('en-IN')}`, 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not update budget'), 'error');
    }
  };

  const handleAddExclusion = async (payload: {
    fromMemberId: string;
    toMemberId: string;
    isDirected: boolean;
    reason: string;
  }) => {
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        exclusions: [
          ...s.exclusions,
          { id: `ex-${Date.now()}`, groupId: s.group.id, ...payload },
        ],
      }));
      showToast('Rule added.', 'success');
      return;
    }
    if (!group || !cognitoSub) return;
    try {
      const client = getAmplifyClient();
      const { errors } = await client.models.Exclusion.create({
        groupId: group.id,
        fromMemberId: payload.fromMemberId,
        toMemberId: payload.toMemberId,
        isDirected: payload.isDirected,
        reason: payload.reason,
        hostUserId: cognitoSub,
        memberUserIds: liveMemberUserIds,
      });
      if (errors?.length) {
        showToast(getAmplifyErrorMessage({ errors }), 'error');
        return;
      }
      void refreshLiveGroupData(group.id);
      showToast('Rule added.', 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not add rule'), 'error');
    }
  };

  const handleDeleteExclusion = async (exclusionId: string) => {
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        exclusions: s.exclusions.filter((e) => e.id !== exclusionId),
      }));
      showToast('Rule removed.');
      return;
    }
    try {
      const client = getAmplifyClient();
      await client.models.Exclusion.delete({ id: exclusionId });
      if (group) void refreshLiveGroupData(group.id);
      showToast('Rule removed.');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not remove rule'), 'error');
    }
  };

  const handleRunDraw = async () => {
    setBusyAction('runDraw');
    try {
      if (isDemoMode) {
        setDemoState((s) => runDemoDraw(s));
        showToast('Names drawn! Open your match on the left.', 'success');
        return;
      }
      if (!group) return;
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.runDraw({ groupId: group.id });
      if (errors?.length || !data?.ok) {
        throw new Error(errors?.[0]?.message || data?.message || 'Draw failed');
      }
      showToast('Names drawn! Open your match on the left.', 'success');
      void refreshLiveGroupData(group.id);
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Unable to draw names.'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteExchange = async () => {
    setBusyAction('completeExchange');
    try {
      if (isDemoMode) {
        setDemoState((s) => ({ ...s, group: { ...s.group, status: 'COMPLETED' } }));
        showToast('Exchange complete! All Santas are revealed.', 'success');
        return;
      }
      if (!group) return;
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.completeExchange({ groupId: group.id });
      if (errors?.length || !data?.ok) {
        throw new Error(errors?.[0]?.message || data?.message || 'Could not complete exchange');
      }
      showToast('Exchange complete! All Santas are revealed.', 'success');
      void refreshLiveGroupData(group.id);
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not complete exchange'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDraw = async () => {
    setBusyAction('resetDraw');
    try {
      if (isDemoMode) {
        setDemoState((s) => ({
          ...s,
          group: { ...s.group, status: 'OPEN' },
          members: s.members.map((m) => ({ ...m, isActive: true })),
          assignments: [],
          qaMessages: [],
          bluffSecrets: {},
        }));
        showToast('Round reset.');
        return;
      }
      if (!group) return;
      const client = getAmplifyClient();
      const { errors } = await client.mutations.resetDraw({ groupId: group.id });
      if (errors?.length) throw new Error(getAmplifyErrorMessage({ errors }));
      showToast('Round reset.');
      void refreshLiveGroupData(group.id);
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Reset failed'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRepairDropout = async (droppedMemberId: string, force = false) => {
    setBusyAction(`repair:${droppedMemberId}`);
    try {
      if (isDemoMode) {
        const { nextState, affectedCount } = repairDemoDropout(
          demoState,
          droppedMemberId,
          force
        );
        setDemoState(nextState);
        showToast(
          `Fixed! ${affectedCount} buyer updated; everyone else kept their match.`,
          'success'
        );
        return;
      }
      if (!group) return;
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.repairDropout({
        groupId: group.id,
        droppedMemberId,
        force,
      });
      if (errors?.length || !data?.ok) {
        throw new Error(errors?.[0]?.message || data?.message || 'Fix failed');
      }
      showToast(data.message ?? 'Fixed without revealing matches!', 'success');
      void refreshLiveGroupData(group.id);
    } catch (err) {
      const msg = getAmplifyErrorMessage(err, 'Fix failed');
      if (!msg.includes('DROPOUT_GIFT_ALREADY_SHIPPED')) {
        showToast(msg, 'error');
      }
      throw new Error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddWishlist = async (payload: {
    title: string;
    priceInr: number;
    note: string;
    url: string;
  }) => {
    if (!currentMember || !group) return;
    if (isDemoMode) {
      const nextItem: WishlistItemView = {
        id: `w-${Date.now()}`,
        groupId: group.id,
        memberId: currentMember.id,
        userId: currentMember.userId,
        title: payload.title,
        priceInr: payload.priceInr,
        note: payload.note || null,
        url: payload.url || null,
      };
      setDemoState((s) => ({
        ...s,
        wishlists: [...s.wishlists, nextItem],
        members: s.members.map((m) =>
          m.id === currentMember.id ? { ...m, wishlistCount: m.wishlistCount + 1 } : m
        ),
      }));
      showToast('Added to your list!', 'success');
      return;
    }

    try {
      const client = getAmplifyClient();
      const { errors } = await client.models.WishlistItem.create({
        groupId: group.id,
        memberId: currentMember.id,
        userId: currentMember.userId,
        title: payload.title,
        priceInr: payload.priceInr,
        note: payload.note || null,
        url: payload.url || null,
      });
      if (errors?.length) {
        showToast(getAmplifyErrorMessage({ errors }), 'error');
        return;
      }
      const { errors: syncErrors } = await client.mutations.syncMyWishlistCount({
        groupId: group.id,
      });
      if (syncErrors?.length) {
        console.warn('Wishlist count sync warning:', getAmplifyErrorMessage({ errors: syncErrors }));
      }
      void refreshLiveGroupData(group.id);
      showToast('Added to your list!', 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not add item'), 'error');
    }
  };

  const handleDeleteWishlist = async (itemId: string) => {
    if (!currentMember) return;
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        wishlists: s.wishlists.filter((w) => w.id !== itemId),
        members: s.members.map((m) =>
          m.id === currentMember.id
            ? { ...m, wishlistCount: Math.max(0, m.wishlistCount - 1) }
            : m
        ),
      }));
      showToast('Removed item.');
      return;
    }

    try {
      const client = getAmplifyClient();
      await client.models.WishlistItem.delete({ id: itemId });
      if (group) {
        await client.mutations.syncMyWishlistCount({ groupId: group.id });
        void refreshLiveGroupData(group.id);
      }
      showToast('Removed item.');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not remove item'), 'error');
    }
  };

  const handleUpdateGiftStatus = async (payload: {
    assignmentId: string;
    giftStatus?: GiftStatus;
    markRevealed?: boolean;
    clearNotice?: boolean;
  }) => {
    const nowLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        assignments: s.assignments.map((a) => {
          if (a.id !== payload.assignmentId) return a;
          return {
            ...a,
            giftStatus: payload.giftStatus ?? a.giftStatus,
            revealedAt:
              payload.markRevealed && !a.revealedAt ? new Date().toISOString() : a.revealedAt,
            reassignedNotice: payload.clearNotice ? null : a.reassignedNotice,
            updatedAtLabel: nowLabel,
          };
        }),
      }));
      return;
    }

    setLiveMatch((prev) =>
      prev && prev.assignmentId === payload.assignmentId
        ? {
          ...prev,
          giftStatus: payload.giftStatus ?? prev.giftStatus,
          revealedAt:
            payload.markRevealed && !prev.revealedAt ? new Date().toISOString() : prev.revealedAt,
          reassignedNotice: payload.clearNotice ? null : prev.reassignedNotice,
          updatedAtLabel: nowLabel,
        }
        : prev
    );

    try {
      const client = getAmplifyClient();
      const { errors } = await client.mutations.updateGiftStatus({
        assignmentId: payload.assignmentId,
        giftStatus: payload.giftStatus,
        markRevealed: payload.markRevealed,
        clearNotice: payload.clearNotice,
      });
      if (errors?.length) {
        showToast(getAmplifyErrorMessage({ errors }), 'error');
        if (group) void refreshLiveMatch(group.id);
      } else if (group) {
        void refreshLivePulse(group.id);
      }
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not update gift status'), 'error');
      if (group) void refreshLiveMatch(group.id);
    }
  };

  const handleSendQa = async (
    perspective: QaPerspective,
    body: string,
    options?: {
      kind?: QaMessageKind;
      vibeTag?: SantaVibeId;
      meta?: QaMessageMeta | null;
    }
  ) => {
    setBusyAction('sendQa');
    try {
      if (isDemoMode) {
        setDemoState((s) => appendDemoQaMessage(s, perspective, body, options));
        showToast(
          options?.kind === 'BLUFF'
            ? '2 Truths & 1 Lie sent!'
            : options?.kind === 'CLUE'
              ? 'Secret clue dropped!'
              : options?.kind === 'DARE'
                ? 'Dare sent!'
                : 'Note sent!',
          'success'
        );
        return;
      }
      if (!group) return;
      const client = getAmplifyClient();
      const { errors } = await client.mutations.sendQaMessage({
        groupId: group.id,
        perspective,
        body,
        kind: options?.kind ?? 'TEXT',
        vibeTag: options?.vibeTag ?? 'CLASSIC',
        metaJson: options?.meta ? JSON.stringify(options.meta) : undefined,
      });
      if (errors?.length) throw new Error(getAmplifyErrorMessage({ errors }));
      showToast('Sent!', 'success');
      await refreshLiveQa(group.id);
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Failed to send'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGuessBluff = async (messageId: string, guessedIndex: number) => {
    setBusyAction(`bluff:${messageId}`);
    try {
      if (isDemoMode) {
        const { nextState, wasCorrect } = guessDemoQaBluff(demoState, messageId, guessedIndex);
        setDemoState(nextState);
        showToast(
          wasCorrect ? 'Nice catch — you spotted the lie!' : 'Fooled! That one was actually true.',
          wasCorrect ? 'success' : undefined
        );
        return;
      }
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.guessQaBluff({
        messageId,
        guessedIndex,
      });
      if (errors?.length || !data?.ok) {
        throw new Error(getAmplifyErrorMessage({ errors }, 'Could not check bluff'));
      }
      showToast(
        data.wasCorrect ? 'Nice catch — you spotted the lie!' : 'Fooled! That one was actually true.',
        data.wasCorrect ? 'success' : undefined
      );
      if (group) void refreshLiveQa(group.id);
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not check bluff'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevealClue = async (messageId: string) => {
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        qaMessages: s.qaMessages.map((m) =>
          m.id === messageId
            ? { ...m, isRead: true, meta: { ...(m.meta ?? {}), revealed: true } }
            : m
        ),
      }));
      return;
    }
    const target = liveQa.find((m) => m.id === messageId);
    const nextMeta = { ...(target?.meta ?? {}), revealed: true };
    setLiveQa((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, isRead: true, meta: nextMeta } : m))
    );
    try {
      const client = getAmplifyClient();
      await client.models.QaMessage.update({
        id: messageId,
        isRead: true,
        metaJson: JSON.stringify(nextMeta),
      });
    } catch (err) {
      console.warn('Could not persist clue reveal:', getAmplifyErrorMessage(err));
    }
  };

  const handleSaveIcebreaker = async (promptId: string, answer: string) => {
    if (!currentMember) return;
    const trimmed = answer.trim();
    if (!trimmed) return;
    const nextIcebreakers = {
      ...(currentMember.icebreakers ?? {}),
      [promptId]: trimmed.slice(0, 120),
    };

    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        members: s.members.map((m) =>
          m.id === currentMember.id ? { ...m, icebreakers: nextIcebreakers } : m
        ),
      }));
      showToast('Icebreaker saved to your friend card!', 'success');
      return;
    }

    try {
      if (!group) return;
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.saveIcebreaker({
        groupId: group.id,
        promptId,
        answer: trimmed.slice(0, 120),
      });
      if (errors?.length || !data?.ok) {
        showToast(getAmplifyErrorMessage({ errors }, 'Could not save answer'), 'error');
        return;
      }
      void refreshLiveGroupData(group.id);
      showToast('Icebreaker saved to your friend card!', 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not save answer'), 'error');
    }
  };

  const handleMarkThreadRead = async (perspective: QaPerspective) => {
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        qaMessages: s.qaMessages.map((m) =>
          m.viewerUserId === s.currentUserId && m.perspective === perspective
            ? { ...m, isRead: true }
            : m
        ),
      }));
      return;
    }

    const unread = liveQa.filter(
      (m) => m.perspective === perspective && !m.isRead && !m.isArchived
    );
    if (unread.length === 0) return;
    try {
      const client = getAmplifyClient();
      await Promise.all(
        unread.map((m) => client.models.QaMessage.update({ id: m.id, isRead: true }))
      );
      setLiveQa((prev) =>
        prev.map((m) => (m.perspective === perspective ? { ...m, isRead: true } : m))
      );
    } catch (err) {
      console.warn('Could not mark messages read:', getAmplifyErrorMessage(err));
    }
  };

  const handleSaveSettings = async (payload: {
    displayName: string;
    city: string;
    householdTag: string;
    pinCode: string;
    fullAddress: string;
  }) => {
    if (!currentMember) return;
    if (isDemoMode) {
      setDemoState((s) => ({
        ...s,
        members: s.members.map((m) =>
          m.id === currentMember.id
            ? {
              ...m,
              displayName: payload.displayName,
              city: payload.city,
              householdTag: payload.householdTag || null,
            }
            : m
        ),
        secrets: {
          ...s.secrets,
          [currentMember.userId]: {
            ...(s.secrets[currentMember.userId] ?? { email: '' }),
            pinCode: payload.pinCode || null,
            fullAddress: payload.fullAddress || null,
          },
        },
      }));
      showToast('Saved!', 'success');
      return;
    }

    try {
      if (!group) return;
      const client = getAmplifyClient();
      const { data, errors } = await client.mutations.updateMyProfile({
        groupId: group.id,
        displayName: payload.displayName,
        city: payload.city,
        householdTag: payload.householdTag || null,
      });
      if (errors?.length || !data?.ok) {
        showToast(getAmplifyErrorMessage({ errors }, 'Failed to save changes'), 'error');
        return;
      }
      if (liveSecret?.id) {
        await client.models.MemberSecret.update({
          id: liveSecret.id,
          pinCode: payload.pinCode || null,
          fullAddress: payload.fullAddress || null,
        });
      }
      void refreshLiveGroupData(group.id);
      showToast('Saved!', 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Failed to save changes'), 'error');
    }
  };

  const clearLiveGroupView = useCallback(() => {
    setLiveGroup(null);
    setLiveMemberUserIds([]);
    setLiveMembers([]);
    setLiveSecret(null);
    setLiveExclusions([]);
    setLiveWishlist([]);
    setLiveQa([]);
    setLiveMatch(null);
    setLivePulse(null);
    setLiveReveal([]);
  }, []);

  if (hasAmplifyOutputs && !authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono text-xs text-muted">
        LOADING SESSION…
      </div>
    );
  }

  if (hasAmplifyOutputs && !cognitoSub && !forceDemoMode) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full os-window rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-bold text-cream">Secret Santa</h1>
          <p className="text-xs text-muted">
            Sign in with your account to join your friends—or try the local sandbox.
          </p>
          <div className="space-y-2 pt-2">
            <Link
              href="/login"
              className="block w-full py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold"
            >
              SIGN IN / SIGN UP
            </Link>
            <button
              type="button"
              onClick={() => setForceDemoMode(true)}
              className="w-full py-2.5 rounded-xl hw-key text-cream font-mono text-xs font-semibold"
            >
              TRY LOCAL SANDBOX
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col pb-20 lg:pb-0">
      <Header
        group={group}
        currentMember={currentMember}
        currentEmail={isDemoMode ? currentSecret?.email : cognitoEmail}
        isDemoMode={isDemoMode}
        hasAmplifyOutputs={hasAmplifyOutputs}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        demoMembers={isDemoMode ? demoState.members : []}
        onSwitchDemoUser={(userId) => {
          setDemoState((s) => ({ ...s, currentUserId: userId }));
          const switched = demoState.members.find((m) => m.userId === userId);
          if (switched) showToast(`Playing as ${switched.displayName}`);
        }}
        liveGroups={liveGroups}
        onSwitchLiveGroup={(groupId) => {
          setGroupGateMode(null);
          clearLiveGroupView();
          setLiveGroupId(groupId);
        }}
        onOpenJoinOrCreate={(mode) => {
          if (forceDemoMode) setForceDemoMode(false);
          setGroupGateMode(mode);
        }}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenInvite={() => setInviteModalOpen(true)}
        onRequestSignOutOrReset={() => setResetModalOpen(true)}
      />

      {!isDemoMode && (!liveGroupId || groupGateMode) ? (
        <OnboardingGate
          key={groupGateMode ?? 'initial'}
          defaultEmail={cognitoEmail}
          initialMode={groupGateMode ?? 'create'}
          onCancel={liveGroupId ? () => setGroupGateMode(null) : undefined}
          onCreateGroup={async (payload) => {
            try {
              const client = getAmplifyClient();
              const { data, errors } = await client.mutations.createExchangeGroup(payload);
              if (errors?.length || !data?.ok) {
                showToast(
                  errors?.length ? getAmplifyErrorMessage({ errors }) : 'Could not create group',
                  'error'
                );
                return;
              }
              setGroupGateMode(null);
              clearLiveGroupView();
              setLiveGroupId(data.groupId);
              if (cognitoSub) void loadLiveMemberships(cognitoSub);
              showToast(`Group created! Code: ${data.inviteCode}`, 'success');
            } catch (err) {
              showToast(getAmplifyErrorMessage(err, 'Could not create group'), 'error');
            }
          }}
          onJoinGroup={async (payload) => {
            try {
              const client = getAmplifyClient();
              const { data, errors } = await client.mutations.joinExchangeGroup(payload);
              if (errors?.length || !data?.ok) {
                showToast(
                  errors?.length ? getAmplifyErrorMessage({ errors }) : 'Could not join group',
                  'error'
                );
                return;
              }
              setGroupGateMode(null);
              clearLiveGroupView();
              setLiveGroupId(data.groupId);
              if (cognitoSub) void loadLiveMemberships(cognitoSub);
              showToast('Joined group!', 'success');
            } catch (err) {
              showToast(getAmplifyErrorMessage(err, 'Could not join group'), 'error');
            }
          }}
        />
      ) : group ? (
        <>
          <CornerFestiveAmbience />

          <main className="relative z-10 flex-1 min-h-0 max-w-[1380px] w-full mx-auto px-3 sm:px-6 pt-3 pb-4 lg:pb-16 flex flex-col gap-3">
            {hasAmplifyOutputs && forceDemoMode && (
              <div className="shrink-0 rounded-xl border border-amber/40 bg-amber/10 px-3.5 py-2 text-xs text-cream flex flex-wrap items-center justify-between gap-2">
                <span>Previewing in Local Sandbox.</span>
                <button
                  type="button"
                  onClick={() => setForceDemoMode(false)}
                  className="font-mono text-xs underline text-pineGlow"
                >
                  Switch to Live Account
                </button>
              </div>
            )}

            {/* 2-Window Side-by-Side Desktop Layout */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[0.92fr_1.08fr] gap-5 xl:gap-7 items-start">
              <div className="flex flex-col gap-2 min-h-0 lg:h-full">
                <LeftCozyWindow
                  group={group}
                  activeCount={activeCount}
                  currentMember={currentMember}
                  members={members}
                  isDemoMode={isDemoMode}
                  match={currentMatch}
                  matchedMember={matchedMember}
                  pulse={currentPulse}
                  revealPairs={currentReveal}
                  loadingMatch={loadingMatch}
                  busyAction={busyAction}
                  onRunDraw={handleRunDraw}
                  onCompleteExchange={handleCompleteExchange}
                  onResetDraw={handleResetDraw}
                  onUpdateBudget={handleUpdateBudget}
                  onOpenInvite={() => setInviteModalOpen(true)}
                  onOpenChat={() => setActiveTab('qa')}
                  onUpdateStatus={handleUpdateGiftStatus}
                />
                <SantaSleighStage className="hidden lg:block flex-1 min-h-0" />
              </div>

              <RightFilesWindow
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                isDemoMode={isDemoMode}
                group={group}
                members={members}
                exclusions={exclusions}
                currentMember={currentMember}
                myWishlist={myWishlist}
                qaMessages={myQaMessages}
                qaUnreadCount={qaUnreadCount}
                busyAction={busyAction}
                onOpenAddWishlist={() => setWishlistModalOpen(true)}
                onDeleteWishlist={handleDeleteWishlist}
                onAddExclusion={handleAddExclusion}
                onDeleteExclusion={handleDeleteExclusion}
                onRepairDropout={handleRepairDropout}
                onSendQa={handleSendQa}
                onGuessBluff={handleGuessBluff}
                onRevealClue={handleRevealClue}
                onSaveIcebreaker={handleSaveIcebreaker}
                onMarkThreadRead={handleMarkThreadRead}
              />
            </div>
          </main>

          <FloatingDock
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            qaUnreadCount={qaUnreadCount}
          />

          <WishlistModal
            open={wishlistModalOpen}
            budgetInr={group.budgetInr}
            onClose={() => setWishlistModalOpen(false)}
            onSubmit={handleAddWishlist}
          />
          <InviteModal
            open={inviteModalOpen}
            group={group}
            onClose={() => setInviteModalOpen(false)}
          />
          <SettingsModal
            open={settingsModalOpen}
            member={currentMember}
            secret={currentSecret}
            onClose={() => setSettingsModalOpen(false)}
            onSave={handleSaveSettings}
          />
          <ResetOrSignOutModal
            open={resetModalOpen}
            isDemoMode={isDemoMode}
            onClose={() => setResetModalOpen(false)}
            onConfirm={async () => {
              if (isDemoMode) {
                setDemoState(createInitialDemoState());
                showToast('Sandbox reset.', 'success');
              } else {
                try {
                  await signOut();
                } catch (err) {
                  console.warn('Sign out warning:', getAmplifyErrorMessage(err));
                }
                setCognitoSub(null);
                setLiveGroupId(null);
                setLiveGroups([]);
                setGroupGateMode(null);
                clearLiveGroupView();
                showToast('Signed out.');
              }
            }}
          />
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center p-8 font-mono text-xs text-muted">
          LOADING GROUP…
        </div>
      )}
    </div>
  );
}
