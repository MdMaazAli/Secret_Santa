import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { santaEngine } from '../functions/santa-engine/resource';

const schema = a
  .schema({
    Group: a
      .model({
        name: a.string().required(),
        inviteCode: a.string().required(),
        budgetInr: a.integer().default(1000),
        exchangeDate: a.string().default('2026-12-24'),
        hostUserId: a.string().required(),
        memberUserIds: a.string().array(),
        status: a.enum(['OPEN', 'DRAWN', 'COMPLETED']),
        members: a.hasMany('Member', 'groupId'),
        exclusions: a.hasMany('Exclusion', 'groupId'),
        assignments: a.hasMany('Assignment', 'groupId'),
        qaMessages: a.hasMany('QaMessage', 'groupId'),
      })
      .secondaryIndexes((index) => [
        index('inviteCode').queryField('listGroupsByInviteCode'),
      ])
      .authorization((allow) => [
        allow.ownersDefinedIn('memberUserIds').identityClaim('sub').to(['read']),
        allow.ownerDefinedIn('hostUserId').identityClaim('sub').to(['update', 'delete']),
      ]),

    Member: a
      .model({
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
        userId: a.string().required(),
        hostUserId: a.string().required(),
        memberUserIds: a.string().array(),
        displayName: a.string().required(),
        city: a.string().required(),
        householdTag: a.string(),
        lastYearTargetMemberId: a.id(),
        role: a.enum(['HOST', 'MEMBER']),
        isActive: a.boolean().default(true),
        wishlistCount: a.integer().default(0),
        icebreakersJson: a.string(),
      })
      .secondaryIndexes((index) => [
        index('groupId').queryField('listMembersByGroup'),
      ])
      .authorization((allow) => [
        // All Member writes go exclusively through santa-engine Lambda IAM role
        // so members cannot escalate their own role or tamper with isActive.
        allow.ownersDefinedIn('memberUserIds').identityClaim('sub').to(['read']),
      ]),

    MemberSecret: a
      .model({
        groupId: a.id().required(),
        memberId: a.id().required(),
        userId: a.string().required(),
        email: a.string().required(),
        pinCode: a.string(),
        fullAddress: a.string(),
      })
      .authorization((allow) => [
        allow.ownerDefinedIn('userId').identityClaim('sub').to(['read', 'update']),
      ]),

    WishlistItem: a
      .model({
        groupId: a.id().required(),
        memberId: a.id().required(),
        userId: a.string().required(),
        title: a.string().required(),
        priceInr: a.integer().required(),
        note: a.string(),
        url: a.string(),
      })
      .authorization((allow) => [
        allow.ownerDefinedIn('userId').identityClaim('sub'),
      ]),

    Exclusion: a
      .model({
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
        fromMemberId: a.id().required(),
        toMemberId: a.id().required(),
        isDirected: a.boolean().default(false),
        reason: a.string(),
        hostUserId: a.string().required(),
        memberUserIds: a.string().array(),
      })
      .authorization((allow) => [
        allow.ownersDefinedIn('memberUserIds').identityClaim('sub').to(['read']),
        allow.ownerDefinedIn('hostUserId').identityClaim('sub').to(['create', 'delete']),
      ]),

    Assignment: a
      .model({
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
        giverUserId: a.string().required(),
        giverMemberId: a.id().required(),
        receiverMemberId: a.id().required(),
        giftStatus: a.enum(['PENDING', 'ORDERED', 'SHIPPED', 'DELIVERED']),
        revealedAt: a.datetime(),
        reassignedNotice: a.string(),
        updatedAtLabel: a.string(),
      })
      .secondaryIndexes((index) => [
        index('groupId').queryField('listAssignmentsByGroup'),
      ])
      .authorization((allow) => [
        // ZERO-PEEK RULE: Only the giver can read their own row.
        // All writes happen exclusively through santa-engine Lambda IAM role.
        allow.ownerDefinedIn('giverUserId').identityClaim('sub').to(['read']),
      ]),

    QaMessage: a
      .model({
        groupId: a.id().required(),
        group: a.belongsTo('Group', 'groupId'),
        viewerUserId: a.string().required(),
        perspective: a.enum(['TO_RECIPIENT', 'FROM_SANTA']),
        senderRole: a.enum(['ME', 'SANTA', 'RECIPIENT']),
        kind: a.enum(['TEXT', 'BLUFF', 'DARE', 'CLUE']),
        vibeTag: a.string(),
        pairKey: a.string(),
        metaJson: a.string(),
        body: a.string().required(),
        isRead: a.boolean().default(false),
        isArchived: a.boolean().default(false),
      })
      .secondaryIndexes((index) => [
        index('groupId').queryField('listQaMessagesByGroup'),
      ])
      .authorization((allow) => [
        // Zero identity fields exposed; each participant reads only their own viewer copy.
        allow.ownerDefinedIn('viewerUserId').identityClaim('sub').to(['read', 'update']),
      ]),

    // Custom return types for Lambda-backed operations
    GroupJoinResult: a.customType({
      ok: a.boolean().required(),
      groupId: a.id().required(),
      memberId: a.id().required(),
      inviteCode: a.string().required(),
      message: a.string(),
    }),

    DrawActionResult: a.customType({
      ok: a.boolean().required(),
      assignedCount: a.integer(),
      affectedCount: a.integer(),
      strategy: a.string(),
      message: a.string(),
    }),

    GiftStatusResult: a.customType({
      ok: a.boolean().required(),
      assignmentId: a.id().required(),
      giftStatus: a.string().required(),
      revealedAt: a.string(),
      updatedAtLabel: a.string(),
    }),

    MatchedWishlistItem: a.customType({
      id: a.id().required(),
      title: a.string().required(),
      priceInr: a.integer().required(),
      note: a.string(),
      url: a.string(),
    }),

    MatchDetailsResult: a.customType({
      ok: a.boolean().required(),
      assignmentId: a.id(),
      receiverMemberId: a.id(),
      displayName: a.string(),
      city: a.string(),
      pinCode: a.string(),
      fullAddress: a.string(),
      maskedAddress: a.string(),
      giftStatus: a.string(),
      revealedAt: a.string(),
      reassignedNotice: a.string(),
      updatedAtLabel: a.string(),
      wishlistItems: a.ref('MatchedWishlistItem').array(),
    }),

    QaSendResult: a.customType({
      ok: a.boolean().required(),
      messageId: a.id().required(),
    }),

    QaBluffResult: a.customType({
      ok: a.boolean().required(),
      messageId: a.id().required(),
      guessedIndex: a.integer().required(),
      lieIndex: a.integer().required(),
      wasCorrect: a.boolean().required(),
    }),

    SimpleActionResult: a.customType({
      ok: a.boolean().required(),
      message: a.string(),
    }),

    GroupPulseResult: a.customType({
      ok: a.boolean().required(),
      totalCount: a.integer().required(),
      pendingCount: a.integer().required(),
      orderedCount: a.integer().required(),
      shippedCount: a.integer().required(),
      deliveredCount: a.integer().required(),
      incomingGiftStatus: a.string(),
    }),

    RevealPair: a.customType({
      giverMemberId: a.id().required(),
      giverName: a.string().required(),
      receiverMemberId: a.id().required(),
      receiverName: a.string().required(),
      giftStatus: a.string().required(),
    }),

    ExchangeRevealResult: a.customType({
      ok: a.boolean().required(),
      pairs: a.ref('RevealPair').array(),
    }),

    SantaRushEvent: a.customType({
      groupId: a.id().required(),
      kind: a.string().required(),
      memberId: a.string().required(),
      displayName: a.string().required(),
      payloadJson: a.string().required(),
      sentAtMs: a.float().required(),
    }),

    // Custom Lambda-backed queries & mutations
    createExchangeGroup: a
      .mutation()
      .arguments({
        name: a.string().required(),
        budgetInr: a.integer().required(),
        exchangeDate: a.string(),
        displayName: a.string().required(),
        city: a.string().required(),
        email: a.string().required(),
        pinCode: a.string(),
        fullAddress: a.string(),
        householdTag: a.string(),
      })
      .returns(a.ref('GroupJoinResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    joinExchangeGroup: a
      .mutation()
      .arguments({
        inviteCode: a.string().required(),
        displayName: a.string().required(),
        city: a.string().required(),
        email: a.string().required(),
        pinCode: a.string(),
        fullAddress: a.string(),
        householdTag: a.string(),
      })
      .returns(a.ref('GroupJoinResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    runDraw: a
      .mutation()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('DrawActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    resetDraw: a
      .mutation()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('DrawActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    repairDropout: a
      .mutation()
      .arguments({
        groupId: a.id().required(),
        droppedMemberId: a.id().required(),
        force: a.boolean(),
      })
      .returns(a.ref('DrawActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    updateGiftStatus: a
      .mutation()
      .arguments({
        assignmentId: a.id().required(),
        giftStatus: a.enum(['PENDING', 'ORDERED', 'SHIPPED', 'DELIVERED']),
        markRevealed: a.boolean(),
        clearNotice: a.boolean(),
      })
      .returns(a.ref('GiftStatusResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    getMyMatchDetails: a
      .query()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('MatchDetailsResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    sendQaMessage: a
      .mutation()
      .arguments({
        groupId: a.id().required(),
        perspective: a.enum(['TO_RECIPIENT', 'FROM_SANTA']),
        body: a.string().required(),
        kind: a.enum(['TEXT', 'BLUFF', 'DARE', 'CLUE']),
        vibeTag: a.string(),
        metaJson: a.string(),
      })
      .returns(a.ref('QaSendResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    guessQaBluff: a
      .mutation()
      .arguments({
        messageId: a.id().required(),
        guessedIndex: a.integer().required(),
      })
      .returns(a.ref('QaBluffResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    completeExchange: a
      .mutation()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('DrawActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    getExchangeReveal: a
      .query()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('ExchangeRevealResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    getGroupPulse: a
      .query()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('GroupPulseResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    updateMyProfile: a
      .mutation()
      .arguments({
        groupId: a.id().required(),
        displayName: a.string().required(),
        city: a.string().required(),
        householdTag: a.string(),
      })
      .returns(a.ref('SimpleActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    saveIcebreaker: a
      .mutation()
      .arguments({
        groupId: a.id().required(),
        promptId: a.string().required(),
        answer: a.string().required(),
      })
      .returns(a.ref('SimpleActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    syncMyWishlistCount: a
      .mutation()
      .arguments({ groupId: a.id().required() })
      .returns(a.ref('SimpleActionResult'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santaEngine)),

    publishSantaRushEvent: a
      .mutation()
      .arguments({
        groupId: a.id().required(),
        kind: a.string().required(),
        memberId: a.string().required(),
        displayName: a.string().required(),
        payloadJson: a.string().required(),
        sentAtMs: a.float().required(),
      })
      .returns(a.ref('SantaRushEvent'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.custom({ entry: './santaRushPub.js' })),

    onSantaRushEvent: a
      .subscription()
      .for(a.ref('publishSantaRushEvent'))
      .arguments({
        groupId: a.id().required(),
      })
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.custom({ entry: './santaRushSub.js' })),
  })
  .authorization((allow) => [allow.resource(santaEngine)]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },

});
