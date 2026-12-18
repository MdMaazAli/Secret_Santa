import { randomUUID } from 'node:crypto';
import type { AppSyncIdentityCognito } from 'aws-lambda';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { env } from '$amplify/env/santa-engine';
import type { Schema } from '../../data/resource';
import {
  repairDropoutChain,
  solveConstrainedDraw,
  type AssignmentRecord,
  type GiftStatus,
} from './solver';

interface AmplifyFunctionEvent {
  typeName?: string;
  fieldName?: string;
  info?: { fieldName?: string };
  arguments?: Record<string, unknown>;
  identity?: AppSyncIdentityCognito | null;
}

type AmplifyClient = ReturnType<typeof generateClient<Schema>>;
let cachedClientPromise: Promise<AmplifyClient> | null = null;

async function getClient(): Promise<AmplifyClient> {
  if (!cachedClientPromise) {
    cachedClientPromise = (async () => {
      const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
      Amplify.configure(resourceConfig, libraryOptions);
      return generateClient<Schema>({ authMode: 'iam' });
    })();
  }
  return cachedClientPromise;
}

function getCallerSub(event: AmplifyFunctionEvent): string {
  const identity = event.identity;
  if (!identity?.sub) {
    throw new Error('UNAUTHORIZED: Cognito user identity required.');
  }
  return identity.sub;
}

function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `SANTA-2026-${suffix}`;
}

function formatMaskedAddress(city: string, pinCode?: string | null): string {
  return `••• •••••••, ${city}${pinCode ? ` ${pinCode}` : ''}`;
}

function formatTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

async function listAll<T>(
  fetchPage: (nextToken?: string | null) => Promise<{
    data?: T[] | null;
    nextToken?: string | null;
    errors?: Array<{ message: string }>;
  }>
): Promise<T[]> {
  const items: T[] = [];
  let token: string | null | undefined = undefined;
  do {
    const res = await fetchPage(token);
    if (res.errors?.length) {
      throw new Error(res.errors.map((e) => e.message).join('; '));
    }
    if (res.data) items.push(...res.data);
    token = res.nextToken;
  } while (token);
  return items;
}

export const handler = async (event: AmplifyFunctionEvent) => {
  const client = await getClient();
  const callerSub = getCallerSub(event);
  const fieldName = event.fieldName ?? event.info?.fieldName ?? '';
  const args = event.arguments ?? {};

  switch (fieldName) {
    case 'createExchangeGroup': {
      const name = String(args.name ?? '').trim();
      const budgetInr = Math.max(50, Number(args.budgetInr ?? 1000));
      const exchangeDate = String(args.exchangeDate ?? '2026-12-24');
      const displayName = String(args.displayName ?? '').trim();
      const city = String(args.city ?? '').trim();
      const email = String(args.email ?? '').trim();
      const pinCode = args.pinCode ? String(args.pinCode).trim() : null;
      const fullAddress = args.fullAddress ? String(args.fullAddress).trim() : null;
      const householdTag = args.householdTag ? String(args.householdTag).trim() : null;

      if (!name || !displayName || !city || !email) {
        throw new Error('INVALID_INPUT: Group name, display name, city, and email are required.');
      }

      const inviteCode = generateInviteCode();
      const { data: group, errors: groupErrors } = await client.models.Group.create({
        name,
        inviteCode,
        budgetInr,
        exchangeDate,
        hostUserId: callerSub,
        memberUserIds: [callerSub],
        status: 'OPEN',
      });
      if (groupErrors?.length || !group) {
        throw new Error(groupErrors?.map((e) => e.message).join('; ') || 'FAILED_CREATE_GROUP');
      }

      const { data: member, errors: memberErrors } = await client.models.Member.create({
        groupId: group.id,
        userId: callerSub,
        hostUserId: callerSub,
        memberUserIds: [callerSub],
        displayName,
        city,
        householdTag,
        role: 'HOST',
        isActive: true,
        wishlistCount: 0,
      });
      if (memberErrors?.length || !member) {
        throw new Error(memberErrors?.map((e) => e.message).join('; ') || 'FAILED_CREATE_MEMBER');
      }

      const { errors: secretErrors } = await client.models.MemberSecret.create({
        groupId: group.id,
        memberId: member.id,
        userId: callerSub,
        email,
        pinCode,
        fullAddress,
      });
      if (secretErrors?.length) {
        throw new Error(secretErrors.map((e) => e.message).join('; '));
      }

      return {
        ok: true,
        groupId: group.id,
        memberId: member.id,
        inviteCode,
        message: 'Exchange group created.',
      };
    }

    case 'joinExchangeGroup': {
      const inviteCode = String(args.inviteCode ?? '').trim().toUpperCase();
      const displayName = String(args.displayName ?? '').trim();
      const city = String(args.city ?? '').trim();
      const email = String(args.email ?? '').trim();
      const pinCode = args.pinCode ? String(args.pinCode).trim() : null;
      const fullAddress = args.fullAddress ? String(args.fullAddress).trim() : null;
      const householdTag = args.householdTag ? String(args.householdTag).trim() : null;

      if (!inviteCode || !displayName || !city || !email) {
        throw new Error('INVALID_INPUT: Invite code, name, city, and email are required.');
      }

      const { data: groups, errors: lookupErrors } =
        await client.models.Group.listGroupsByInviteCode({ inviteCode });
      if (lookupErrors?.length) {
        throw new Error(lookupErrors.map((e) => e.message).join('; '));
      }
      const group = groups?.[0];
      if (!group) {
        throw new Error('GROUP_NOT_FOUND: Invalid invite code.');
      }

      const existingMembers = await listAll((nextToken) =>
        client.models.Member.list({
          filter: { groupId: { eq: group.id } },
          nextToken,
        })
      );

      const already = existingMembers.find((m) => m.userId === callerSub);
      if (already) {
        return {
          ok: true,
          groupId: group.id,
          memberId: already.id,
          inviteCode: group.inviteCode,
          message: 'Already a member of this group.',
        };
      }

      if (group.status !== 'OPEN') {
        throw new Error('GROUP_ALREADY_DRAWN: Cannot join after the draw has run.');
      }

      const nextMemberUserIds = Array.from(
        new Set([...(group.memberUserIds ?? []).filter((x): x is string => Boolean(x)), callerSub])
      );

      await client.models.Group.update({
        id: group.id,
        memberUserIds: nextMemberUserIds,
      });

      await Promise.all(
        existingMembers.map((m) =>
          client.models.Member.update({
            id: m.id,
            memberUserIds: nextMemberUserIds,
          })
        )
      );

      const existingExclusions = await listAll((nextToken) =>
        client.models.Exclusion.list({
          filter: { groupId: { eq: group.id } },
          nextToken,
        })
      );
      await Promise.all(
        existingExclusions.map((ex) =>
          client.models.Exclusion.update({
            id: ex.id,
            memberUserIds: nextMemberUserIds,
          })
        )
      );

      const { data: member, errors: memberErrors } = await client.models.Member.create({
        groupId: group.id,
        userId: callerSub,
        hostUserId: group.hostUserId,
        memberUserIds: nextMemberUserIds,
        displayName,
        city,
        householdTag,
        role: 'MEMBER',
        isActive: true,
        wishlistCount: 0,
      });
      if (memberErrors?.length || !member) {
        throw new Error(memberErrors?.map((e) => e.message).join('; ') || 'FAILED_CREATE_MEMBER');
      }

      await client.models.MemberSecret.create({
        groupId: group.id,
        memberId: member.id,
        userId: callerSub,
        email,
        pinCode,
        fullAddress,
      });

      return {
        ok: true,
        groupId: group.id,
        memberId: member.id,
        inviteCode: group.inviteCode,
        message: 'Joined exchange group.',
      };
    }

    case 'runDraw': {
      const groupId = String(args.groupId ?? '');
      const { data: group } = await client.models.Group.get({ id: groupId });
      if (!group) throw new Error('GROUP_NOT_FOUND');
      if (group.hostUserId !== callerSub) throw new Error('FORBIDDEN: Only host can run draw.');
      if (group.status === 'DRAWN') throw new Error('DRAW_ALREADY_RUN: Reset draw first.');

      const members = await listAll((nextToken) =>
        client.models.Member.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );
      const exclusions = await listAll((nextToken) =>
        client.models.Exclusion.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );

      const pairs = solveConstrainedDraw(
        members.map((m) => ({
          memberId: m.id,
          isActive: m.isActive ?? true,
          householdTag: m.householdTag,
          lastYearTargetMemberId: m.lastYearTargetMemberId,
        })),
        exclusions.map((ex) => ({
          fromMemberId: ex.fromMemberId,
          toMemberId: ex.toMemberId,
          isDirected: ex.isDirected ?? false,
        }))
      );

      const memberById = new Map(members.map((m) => [m.id, m]));
      await Promise.all(
        pairs.map((p) =>
          client.models.Assignment.create({
            groupId,
            giverUserId: memberById.get(p.giverMemberId)!.userId,
            giverMemberId: p.giverMemberId,
            receiverMemberId: p.receiverMemberId,
            giftStatus: 'PENDING',
          })
        )
      );

      await client.models.Group.update({
        id: groupId,
        status: 'DRAWN',
      });

      return {
        ok: true,
        assignedCount: pairs.length,
        affectedCount: pairs.length,
        strategy: 'MRV_BACKTRACKING',
        message: 'Draw completed inside isolated Lambda.',
      };
    }

    case 'resetDraw': {
      const groupId = String(args.groupId ?? '');
      const { data: group } = await client.models.Group.get({ id: groupId });
      if (!group) throw new Error('GROUP_NOT_FOUND');
      if (group.hostUserId !== callerSub) throw new Error('FORBIDDEN: Only host can reset draw.');

      const assignments = await listAll((nextToken) =>
        client.models.Assignment.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );
      await Promise.all(
        assignments.map((a) => client.models.Assignment.delete({ id: a.id }))
      );

      const qaMessages = await listAll((nextToken) =>
        client.models.QaMessage.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );
      await Promise.all(
        qaMessages
          .filter((m) => !m.isArchived)
          .map((m) => client.models.QaMessage.update({ id: m.id, isArchived: true }))
      );

      await client.models.Group.update({
        id: groupId,
        status: 'OPEN',
      });

      return {
        ok: true,
        assignedCount: 0,
        affectedCount: assignments.length,
        strategy: 'RESET',
        message: 'Draw reset and lobby reopened.',
      };
    }

    case 'repairDropout': {
      const groupId = String(args.groupId ?? '');
      const droppedMemberId = String(args.droppedMemberId ?? '');
      const force = Boolean(args.force);

      const { data: group } = await client.models.Group.get({ id: groupId });
      if (!group) throw new Error('GROUP_NOT_FOUND');
      if (group.hostUserId !== callerSub) {
        throw new Error('FORBIDDEN: Only host can handle dropout repair.');
      }
      if (group.status !== 'DRAWN') {
        throw new Error('INVALID_STATE: Draw has not run yet.');
      }

      const [members, exclusions, assignments] = await Promise.all([
        listAll((nextToken) =>
          client.models.Member.list({ filter: { groupId: { eq: groupId } }, nextToken })
        ),
        listAll((nextToken) =>
          client.models.Exclusion.list({ filter: { groupId: { eq: groupId } }, nextToken })
        ),
        listAll((nextToken) =>
          client.models.Assignment.list({ filter: { groupId: { eq: groupId } }, nextToken })
        ),
      ]);

      const records: AssignmentRecord[] = assignments.map((a) => ({
        giverMemberId: a.giverMemberId,
        receiverMemberId: a.receiverMemberId,
        giftStatus: (a.giftStatus ?? 'PENDING') as GiftStatus,
      }));

      const repair = repairDropoutChain(
        records,
        droppedMemberId,
        members.map((m) => ({
          memberId: m.id,
          isActive: m.isActive ?? true,
          householdTag: m.householdTag,
          lastYearTargetMemberId: m.lastYearTargetMemberId,
        })),
        exclusions.map((ex) => ({
          fromMemberId: ex.fromMemberId,
          toMemberId: ex.toMemberId,
          isDirected: ex.isDirected ?? false,
        })),
        { force }
      );

      const nowLabel = formatTimeLabel();
      await client.models.Member.update({
        id: droppedMemberId,
        isActive: false,
      });

      const assignmentByGiver = new Map(assignments.map((a) => [a.giverMemberId, a]));
      const droppedAssignment = assignmentByGiver.get(droppedMemberId);
      if (droppedAssignment) {
        await client.models.Assignment.delete({ id: droppedAssignment.id });
      }

      const affectedUserIds = new Set<string>();
      for (const upd of repair.updated) {
        const existing = assignmentByGiver.get(upd.giverMemberId);
        if (!existing) continue;
        affectedUserIds.add(existing.giverUserId);
        const notice =
          existing.giftStatus === 'ORDERED'
            ? 'Your previous recipient left the exchange (please cancel prior order if possible). Here is your new match!'
            : 'Your previous recipient left the exchange. Here is your updated match!';

        await client.models.Assignment.update({
          id: existing.id,
          receiverMemberId: upd.receiverMemberId,
          giftStatus: 'PENDING',
          revealedAt: null,
          reassignedNotice: notice,
          updatedAtLabel: nowLabel,
        });
      }

      const droppedUserId = members.find((m) => m.id === droppedMemberId)?.userId;
      const qaMessages = await listAll((nextToken) =>
        client.models.QaMessage.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );
      await Promise.all(
        qaMessages
          .filter(
            (q) =>
              !q.isArchived &&
              (q.viewerUserId === droppedUserId ||
                (affectedUserIds.has(q.viewerUserId) && q.perspective === 'TO_RECIPIENT'))
          )
          .map((q) => client.models.QaMessage.update({ id: q.id, isArchived: true }))
      );

      return {
        ok: true,
        assignedCount: assignments.length - 1,
        affectedCount: repair.affectedGivers.length,
        strategy: repair.strategy,
        message: `Repaired cleanly (${repair.affectedGivers.length} giver updated, zero leaks).`,
      };
    }

    case 'updateGiftStatus': {
      const assignmentId = String(args.assignmentId ?? '');
      const { data: existing } = await client.models.Assignment.get({ id: assignmentId });
      if (!existing) throw new Error('ASSIGNMENT_NOT_FOUND');
      if (existing.giverUserId !== callerSub) {
        throw new Error('FORBIDDEN: You can only update your own gift status.');
      }

      const nextStatus = (args.giftStatus ?? existing.giftStatus ?? 'PENDING') as GiftStatus;
      const nextRevealedAt =
        args.markRevealed && !existing.revealedAt
          ? new Date().toISOString()
          : existing.revealedAt ?? null;
      const nextNotice = args.clearNotice ? null : existing.reassignedNotice ?? null;
      const updatedAtLabel = formatTimeLabel();

      const { data: updated, errors } = await client.models.Assignment.update({
        id: assignmentId,
        giftStatus: nextStatus,
        revealedAt: nextRevealedAt,
        reassignedNotice: nextNotice,
        updatedAtLabel,
      });
      if (errors?.length || !updated) {
        throw new Error(errors?.map((e) => e.message).join('; ') || 'UPDATE_FAILED');
      }

      return {
        ok: true,
        assignmentId: updated.id,
        giftStatus: updated.giftStatus ?? 'PENDING',
        revealedAt: updated.revealedAt ?? null,
        updatedAtLabel: updated.updatedAtLabel ?? null,
      };
    }

    case 'getMyMatchDetails': {
      const groupId = String(args.groupId ?? '');
      const assignments = await listAll((nextToken) =>
        client.models.Assignment.list({
          filter: {
            groupId: { eq: groupId },
            giverUserId: { eq: callerSub },
          },
          nextToken,
        })
      );
      const mine = assignments[0];
      if (!mine) {
        return {
          ok: false,
          wishlistItems: [],
        };
      }

      const { data: receiver } = await client.models.Member.get({ id: mine.receiverMemberId });
      if (!receiver) {
        return {
          ok: false,
          wishlistItems: [],
        };
      }

      const [secrets, wishlistItems] = await Promise.all([
        listAll((nextToken) =>
          client.models.MemberSecret.list({
            filter: { memberId: { eq: receiver.id } },
            nextToken,
          })
        ),
        listAll((nextToken) =>
          client.models.WishlistItem.list({
            filter: { memberId: { eq: receiver.id } },
            nextToken,
          })
        ),
      ]);

      const secret = secrets[0];
      return {
        ok: true,
        assignmentId: mine.id,
        receiverMemberId: receiver.id,
        displayName: receiver.displayName,
        city: receiver.city,
        pinCode: secret?.pinCode ?? null,
        fullAddress: secret?.fullAddress ?? null,
        maskedAddress: formatMaskedAddress(receiver.city, secret?.pinCode),
        giftStatus: mine.giftStatus ?? 'PENDING',
        revealedAt: mine.revealedAt ?? null,
        reassignedNotice: mine.reassignedNotice ?? null,
        updatedAtLabel: mine.updatedAtLabel ?? null,
        wishlistItems: wishlistItems.map((w) => ({
          id: w.id,
          title: w.title,
          priceInr: w.priceInr,
          note: w.note ?? null,
          url: w.url ?? null,
        })),
      };
    }

    case 'sendQaMessage': {
      const groupId = String(args.groupId ?? '');
      const perspective = String(args.perspective ?? '') as 'TO_RECIPIENT' | 'FROM_SANTA';
      const body = String(args.body ?? '').trim();
      const rawKind = String(args.kind ?? 'TEXT');
      const kind = (['TEXT', 'BLUFF', 'DARE', 'CLUE'].includes(rawKind) ? rawKind : 'TEXT') as
        | 'TEXT'
        | 'BLUFF'
        | 'DARE'
        | 'CLUE';
      const rawVibe = args.vibeTag ? String(args.vibeTag).trim() : 'CLASSIC';
      const vibeTag = ['CLASSIC', 'CHAOTIC_ELF', 'COZY_GRANDMA', 'PANIC_SANTA', 'DETECTIVE'].includes(
        rawVibe
      )
        ? rawVibe
        : 'CLASSIC';
      const rawMeta = args.metaJson ? String(args.metaJson) : null;

      if (!body || body.length > 500) {
        throw new Error('INVALID_MESSAGE: Message must be 1–500 characters.');
      }

      let myMetaJson: string | null = null;
      let targetMetaJson: string | null = null;
      let pairKey: string | null = null;

      if (kind === 'BLUFF') {
        let parsed: { options?: unknown; lieIndex?: unknown } = {};
        try {
          parsed = rawMeta ? JSON.parse(rawMeta) : {};
        } catch {
          throw new Error('INVALID_BLUFF: Malformed bluff payload.');
        }
        const options = Array.isArray(parsed.options)
          ? parsed.options.map((o) => String(o ?? '').trim()).filter(Boolean)
          : [];
        const lieIndex = Number(parsed.lieIndex);
        if (options.length !== 3 || options.some((o) => o.length > 140)) {
          throw new Error('INVALID_BLUFF: Provide 3 short statements (max 140 chars each).');
        }
        if (!Number.isInteger(lieIndex) || lieIndex < 0 || lieIndex > 2) {
          throw new Error('INVALID_BLUFF: Pick which statement is the lie.');
        }
        pairKey = randomUUID();
        myMetaJson = JSON.stringify({ options, lieIndex });
        targetMetaJson = JSON.stringify({ options });
      } else if (kind === 'CLUE') {
        myMetaJson = JSON.stringify({ wrapped: false, revealed: true });
        targetMetaJson = JSON.stringify({ wrapped: true, revealed: false });
      } else if (rawMeta) {
        myMetaJson = rawMeta;
        targetMetaJson = rawMeta;
      }

      const members = await listAll((nextToken) =>
        client.models.Member.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );
      const callerMember = members.find((m) => m.userId === callerSub);
      if (!callerMember) throw new Error('FORBIDDEN: Not a member of this group.');

      const assignments = await listAll((nextToken) =>
        client.models.Assignment.list({
          filter: { groupId: { eq: groupId } },
          nextToken,
        })
      );

      let targetUserId: string | undefined;
      let targetPerspective: 'TO_RECIPIENT' | 'FROM_SANTA';
      let targetSenderRole: 'SANTA' | 'RECIPIENT';

      if (perspective === 'TO_RECIPIENT') {
        const out = assignments.find((a) => a.giverUserId === callerSub);
        targetUserId = members.find((m) => m.id === out?.receiverMemberId)?.userId;
        targetPerspective = 'FROM_SANTA';
        targetSenderRole = 'SANTA';
      } else {
        const inc = assignments.find((a) => a.receiverMemberId === callerMember.id);
        targetUserId = inc?.giverUserId;
        targetPerspective = 'TO_RECIPIENT';
        targetSenderRole = 'RECIPIENT';
      }

      if (!targetUserId) {
        throw new Error('MATCH_NOT_FOUND: No active Secret Santa link for this thread.');
      }

      const { data: myCopy, errors: err1 } = await client.models.QaMessage.create({
        groupId,
        viewerUserId: callerSub,
        perspective,
        senderRole: 'ME',
        kind,
        vibeTag,
        pairKey,
        metaJson: myMetaJson,
        body,
        isRead: true,
        isArchived: false,
      });
      if (err1?.length || !myCopy) {
        throw new Error(err1?.map((e) => e.message).join('; ') || 'FAILED_CREATE_QA');
      }

      await client.models.QaMessage.create({
        groupId,
        viewerUserId: targetUserId,
        perspective: targetPerspective,
        senderRole: targetSenderRole,
        kind,
        vibeTag,
        pairKey,
        metaJson: targetMetaJson,
        body,
        isRead: false,
        isArchived: false,
      });

      return {
        ok: true,
        messageId: myCopy.id,
      };
    }

    case 'guessQaBluff': {
      const messageId = String(args.messageId ?? '');
      const guessedIndex = Number(args.guessedIndex);
      if (!Number.isInteger(guessedIndex) || guessedIndex < 0 || guessedIndex > 2) {
        throw new Error('INVALID_GUESS: Choose statement 1, 2, or 3.');
      }

      const { data: msg } = await client.models.QaMessage.get({ id: messageId });
      if (!msg) throw new Error('MESSAGE_NOT_FOUND');
      if (msg.viewerUserId !== callerSub) {
        throw new Error('FORBIDDEN: Not your message.');
      }
      if (msg.kind !== 'BLUFF' || msg.senderRole === 'ME' || !msg.pairKey) {
        throw new Error('INVALID_BLUFF_STATE: Only received bluff cards can be guessed.');
      }

      const currentMeta = msg.metaJson
        ? (JSON.parse(msg.metaJson) as {
            options?: string[];
            lieIndex?: number;
            guessedIndex?: number;
            wasCorrect?: boolean;
          })
        : {};

      if (typeof currentMeta.guessedIndex === 'number' && typeof currentMeta.lieIndex === 'number') {
        return {
          ok: true,
          messageId: msg.id,
          guessedIndex: currentMeta.guessedIndex,
          lieIndex: currentMeta.lieIndex,
          wasCorrect: Boolean(currentMeta.wasCorrect),
        };
      }

      const siblings = await listAll((nextToken) =>
        client.models.QaMessage.list({
          filter: {
            groupId: { eq: msg.groupId },
            pairKey: { eq: msg.pairKey! },
          },
          nextToken,
        })
      );
      const senderCopy = siblings.find((s) => s.id !== msg.id && s.senderRole === 'ME');
      if (!senderCopy?.metaJson) {
        throw new Error('BLUFF_ANSWER_MISSING: Could not verify bluff answer.');
      }

      const senderMeta = JSON.parse(senderCopy.metaJson) as {
        options?: string[];
        lieIndex?: number;
      };
      const lieIndex = Number(senderMeta.lieIndex);
      const options = senderMeta.options ?? currentMeta.options ?? [];
      const wasCorrect = guessedIndex === lieIndex;
      const resolvedJson = JSON.stringify({ options, lieIndex, guessedIndex, wasCorrect });

      await Promise.all([
        client.models.QaMessage.update({
          id: msg.id,
          metaJson: resolvedJson,
          isRead: true,
        }),
        client.models.QaMessage.update({
          id: senderCopy.id,
          metaJson: resolvedJson,
        }),
      ]);

      return {
        ok: true,
        messageId: msg.id,
        guessedIndex,
        lieIndex,
        wasCorrect,
      };
    }

    default:
      throw new Error(`UNKNOWN_OPERATION: ${fieldName}`);
  }
};
