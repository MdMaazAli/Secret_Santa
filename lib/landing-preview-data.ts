export interface PreviewFriend {
  id: string;
  userId: string;
  displayName: string;
  city: string;
  role: 'HOST' | 'MEMBER';
  wishlistCount: number;
}

export interface PreviewWishlistItem {
  id: string;
  title: string;
  priceInr: number;
  note: string;
}

export interface PreviewQaMessage {
  id: string;
  perspective: 'TO_RECIPIENT' | 'FROM_SANTA';
  senderRole: 'ME' | 'SANTA' | 'RECIPIENT';
  body: string;
}

export interface LandingFeatureCard {
  tag: string;
  led: 'green' | 'amber' | 'berry';
  title: string;
  description: string;
}

export interface HowItWorksStep {
  num: string;
  title: string;
  detail: string;
}

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export const PREVIEW_FRIENDS: PreviewFriend[] = [
  {
    id: 'pv-aarav',
    userId: 'pv-user-aarav',
    displayName: 'Aarav',
    city: 'New Delhi',
    role: 'HOST',
    wishlistCount: 3,
  },
  {
    id: 'pv-priya',
    userId: 'pv-user-priya',
    displayName: 'Priya',
    city: 'Bengaluru',
    role: 'MEMBER',
    wishlistCount: 2,
  },
  {
    id: 'pv-rohan',
    userId: 'pv-user-rohan',
    displayName: 'Rohan',
    city: 'Mumbai',
    role: 'MEMBER',
    wishlistCount: 4,
  },
  {
    id: 'pv-meera',
    userId: 'pv-user-meera',
    displayName: 'Meera',
    city: 'Pune',
    role: 'MEMBER',
    wishlistCount: 2,
  },
  {
    id: 'pv-kabir',
    userId: 'pv-user-kabir',
    displayName: 'Kabir',
    city: 'Jaipur',
    role: 'MEMBER',
    wishlistCount: 3,
  },
  {
    id: 'pv-ananya',
    userId: 'pv-user-ananya',
    displayName: 'Ananya',
    city: 'Kochi',
    role: 'MEMBER',
    wishlistCount: 2,
  },
];

export const PREVIEW_MATCH = {
  recipientName: 'Priya Nair',
  recipientSeed: 'pv-user-priya',
  city: 'Bengaluru',
  maskedAddress: '••• •••••••, Indiranagar, Bengaluru 560038',
  budgetInr: 1000,
  wishlist: [
    {
      id: 'pw-1',
      title: 'Ceramic Pour-Over Dripper',
      priceInr: 799,
      note: 'Matte forest green or cream if available.',
    },
    {
      id: 'pw-2',
      title: 'Single-Origin Filter Roast (250g)',
      priceInr: 540,
      note: 'Medium roast, whole beans preferred.',
    },
  ] satisfies PreviewWishlistItem[],
};

export const PREVIEW_QA_MESSAGES: PreviewQaMessage[] = [
  {
    id: 'pq-1',
    perspective: 'TO_RECIPIENT',
    senderRole: 'ME',
    body: 'Hey! Do you take whole beans or ground coffee for pour-over?',
  },
  {
    id: 'pq-2',
    perspective: 'TO_RECIPIENT',
    senderRole: 'RECIPIENT',
    body: 'Whole beans please! Thank you, mysterious Santa.',
  },
  {
    id: 'pq-3',
    perspective: 'FROM_SANTA',
    senderRole: 'SANTA',
    body: 'Quick check — any chocolate or nut allergies before I pack the box?',
  },
  {
    id: 'pq-4',
    perspective: 'FROM_SANTA',
    senderRole: 'ME',
    body: 'No allergies at all, dark chocolate is always welcome!',
  },
];

export const LANDING_FEATURES: LandingFeatureCard[] = [
  {
    tag: 'ZERO-PEEK LOCK',
    led: 'green',
    title: 'Even the Host Cannot Peek',
    description:
      'DynamoDB owner rules lock every Assignment row to its giverUserId. Hosts manage budget and exclusions without ever seeing anyone else’s match.',
  },
  {
    tag: 'SANTA-ENGINE',
    led: 'amber',
    title: 'Exclusion & Cycle Solver',
    description:
      'Supports mutual blocks for couples or roommates, directed rules, household tags, and last-year repeat avoidance in one valid gift ring.',
  },
  {
    tag: 'DROPOUT REPAIR',
    led: 'berry',
    title: 'Zero-Leak Late Dropout Fix',
    description:
      'If a friend drops out mid-exchange, santa-engine stitches the cycle back together—preferring PENDING givers over ORDERED or SHIPPED gifts.',
  },
  {
    tag: 'SECRET CHAT',
    led: 'green',
    title: 'Anonymous Two-Way Q&A',
    description:
      'Ask your match about t-shirt sizes, allergies, or roast preferences as “Your Santa”, and reply to your own Santa without exposing identities.',
  },
  {
    tag: 'WISHLIST + INR',
    led: 'amber',
    title: 'Private Wishlists & Cap Meter',
    description:
      'Add gift ideas with INR prices, notes, and links. Friends only see how many items you added; only your Santa reads the full list.',
  },
  {
    tag: 'MULTI-CITY',
    led: 'berry',
    title: 'Masked Shipping Until Reveal',
    description:
      'City stays visible in the lobby while street address and PIN code remain isolated in MemberSecret until your Santa breaks the wax seal.',
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    num: '01',
    title: 'Create or Join with Code',
    detail:
      'Host sets an INR budget, exchange date, and shares a SANTA-2026-XXXX code. Friends sign in right on this page and join in seconds.',
  },
  {
    num: '02',
    title: 'Add Wishlist & Delivery Info',
    detail:
      'Each participant privately saves their street address, PIN code, and gift ideas under the group budget cap.',
  },
  {
    num: '03',
    title: 'Configure Rules & Draw Names',
    detail:
      'Add couple or household exclusions, then run santa-engine to seal every match behind a row-level owner lock.',
  },
  {
    num: '04',
    title: 'Break the Seal, Chat & Ship',
    detail:
      'Pop confetti on your reveal, ask anonymous questions, and track progress from Ordered to Shipped to Arrived.',
  },
];

export const LANDING_FAQS: LandingFaqItem[] = [
  {
    question: 'Can the group host see who got whom?',
    answer:
      'No. Matches live in the Assignment table with DynamoDB owner authorization tied to giverUserId, and the Lambda handler projects only your own recipient.',
  },
  {
    question: 'Can I explore the app without creating an account?',
    answer:
      'Yes. You can test the interactive preview right above or click Launch Local Sandbox in the entry portal below to explore a full 6-friend exchange locally.',
  },
  {
    question: 'What happens if someone drops out after gifts are ordered?',
    answer:
      'santa-engine repairs only the affected link in the directed ring—and prioritizes reassigning givers whose status is still PENDING rather than ORDERED or SHIPPED.',
  },
  {
    question: 'Is my full shipping address visible to the whole group?',
    answer:
      'No. Everyone only sees your city in the Friends grid. Your street address and PIN code are stored separately in MemberSecret and shown only to your assigned Santa.',
  },
];
