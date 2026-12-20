export type GiftStatus = 'PENDING' | 'ORDERED' | 'SHIPPED' | 'DELIVERED';
export type GroupStatus = 'OPEN' | 'DRAWN' | 'COMPLETED';
export type MemberRole = 'HOST' | 'MEMBER';
export type QaPerspective = 'TO_RECIPIENT' | 'FROM_SANTA';
export type QaSenderRole = 'ME' | 'SANTA' | 'RECIPIENT';
export type QaMessageKind = 'TEXT' | 'BLUFF' | 'DARE' | 'CLUE';
export type SantaVibeId =
  | 'CLASSIC'
  | 'CHAOTIC_ELF'
  | 'COZY_GRANDMA'
  | 'PANIC_SANTA'
  | 'DETECTIVE';
export type TabId = 'lobby' | 'wishlist' | 'match' | 'qa' | 'aws';

export interface QaMessageMeta {
  options?: string[];
  lieIndex?: number;
  guessedIndex?: number;
  wasCorrect?: boolean;
  wrapped?: boolean;
  revealed?: boolean;
}

export interface GroupView {
  id: string;
  name: string;
  inviteCode: string;
  budgetInr: number;
  exchangeDate: string;
  hostUserId: string;
  status: GroupStatus;
}

export interface MemberView {
  id: string;
  groupId: string;
  userId: string;
  displayName: string;
  city: string;
  householdTag?: string | null;
  lastYearTargetMemberId?: string | null;
  role: MemberRole;
  isActive: boolean;
  wishlistCount: number;
  icebreakers?: Record<string, string>;
}

export interface ExclusionView {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  isDirected: boolean;
  reason?: string | null;
}

export interface WishlistItemView {
  id: string;
  groupId: string;
  memberId: string;
  userId: string;
  title: string;
  priceInr: number;
  note?: string | null;
  url?: string | null;
}

export interface MatchedWishlistItemView {
  id: string;
  title: string;
  priceInr: number;
  note?: string | null;
  url?: string | null;
}

export interface MatchDetailsView {
  assignmentId: string;
  receiverMemberId: string;
  displayName: string;
  city: string;
  pinCode?: string | null;
  fullAddress?: string | null;
  maskedAddress: string;
  giftStatus: GiftStatus;
  revealedAt?: string | null;
  reassignedNotice?: string | null;
  updatedAtLabel?: string | null;
  wishlistItems: MatchedWishlistItemView[];
}

export interface QaMessageView {
  id: string;
  groupId: string;
  perspective: QaPerspective;
  senderRole: QaSenderRole;
  kind: QaMessageKind;
  vibeTag?: SantaVibeId | null;
  pairKey?: string | null;
  meta?: QaMessageMeta | null;
  body: string;
  isRead: boolean;
  isArchived: boolean;
  createdAt?: string;
}

export interface MemberSecretView {
  id?: string;
  email: string;
  pinCode?: string | null;
  fullAddress?: string | null;
}

export interface GroupPulseView {
  totalCount: number;
  pendingCount: number;
  orderedCount: number;
  shippedCount: number;
  deliveredCount: number;
  incomingGiftStatus: GiftStatus | null;
}

export interface RevealPairView {
  giverMemberId: string;
  giverName: string;
  receiverMemberId: string;
  receiverName: string;
  giftStatus: GiftStatus;
}
