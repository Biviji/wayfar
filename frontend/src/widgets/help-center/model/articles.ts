import { routes } from "@/shared/config/routes";

export type HelpTopicId = "start" | "visas" | "trips" | "documents" | "social" | "account";

export interface HelpTopic {
  id: HelpTopicId;
  title: string;
  /** One line under the title on the topic card. */
  blurb: string;
}

export interface HelpArticle {
  /** Also the anchor: /help#visa-accuracy opens this answer. */
  id: string;
  topic: HelpTopicId;
  question: string;
  /** Paragraphs. Plain text, so search can read it. */
  body: string[];
  links?: { label: string; href: string }[];
  /** Extra words people search with that the text doesn't use. */
  keywords?: string[];
}

export const SUPPORT_EMAIL = "support@wayfar.app";
export const PRIVACY_EMAIL = "privacy@wayfar.app";

export const HELP_TOPICS: HelpTopic[] = [
  { id: "start", title: "Getting started", blurb: "Accounts, your passport, first steps" },
  {
    id: "visas",
    title: "Visas and entry rules",
    blurb: "How results work and how far to trust them",
  },
  { id: "trips", title: "Trips and itinerary", blurb: "Planning, drafts, bookings, journal" },
  {
    id: "documents",
    title: "Documents and photos",
    blurb: "Uploads, file types, who can see them",
  },
  { id: "social", title: "Profiles and following", blurb: "Your profile, followers, likes, feed" },
  { id: "account", title: "Account and privacy", blurb: "Login, passwords, your data, deleting" },
];

/** Search shortcuts under the search box. */
export const POPULAR_SEARCHES = ["visa accuracy", "who sees my documents", "delete account"];

export const HELP_ARTICLES: HelpArticle[] = [
  // Getting started
  {
    id: "what-is-wayfar",
    topic: "start",
    question: "What is Wayfar?",
    body: [
      "Wayfar checks visa and entry rules for your passport and keeps each trip in one place: the plan for every day, how you get there, bookings, documents, and a journal with a recap afterwards.",
      "Wayfar is free.",
    ],
  },
  {
    id: "visa-without-account",
    topic: "start",
    question: "Can I check visas without an account?",
    body: [
      "Yes. Visa check works without signing up: choose your passport and see the rules for every destination, or pick one destination for the full result.",
      "With an account, Wayfar remembers your passport and shows entry requirements inside each trip you plan.",
    ],
    links: [{ label: "Open Visa check", href: routes.visaCheck }],
    keywords: ["guest", "sign up", "free"],
  },
  {
    id: "create-account",
    topic: "start",
    question: "How do I create an account?",
    body: [
      "Sign up with your email and a password, or continue with Google. If you use email, we send you a code to confirm the address. It works for 10 minutes, and you can ask for a new one.",
      "Didn't get the email? Check your spam folder, make sure the address is spelled right, then send a new code.",
    ],
    links: [{ label: "Sign up", href: routes.register }],
    keywords: ["register", "verify", "verification", "code", "email", "spam"],
  },
  {
    id: "why-passport",
    topic: "start",
    question: "Why does Wayfar ask about my passport?",
    body: [
      "Visa rules depend on which country issued your passport, so we ask for your citizenship. If you have more than one, add them all; the first one is the passport we check with.",
      "We also ask when your passport expires, because many countries refuse entry if it runs out too soon after your trip. We never ask for your passport number.",
    ],
    keywords: ["citizenship", "nationality", "expiry", "travel profile", "dual"],
  },

  // Visas
  {
    id: "visa-accuracy",
    topic: "visas",
    question: "How accurate is the visa information?",
    body: [
      "Results come in two kinds. Rules we have checked against an official government source show “Official source · Checked <date>” with a link to that source. All other rules come from an open dataset covering 199 passports; they are marked as unconfirmed and ask you to confirm with the embassy.",
      "Rules can change at short notice, so confirm with the embassy or the official government website before you book or travel. Final entry decisions are made by border officials.",
    ],
    keywords: ["accurate", "source", "official", "verified", "unconfirmed", "embassy", "trust"],
  },
  {
    id: "visa-labels",
    topic: "visas",
    question: "What do visa-free, ETA, e-Visa and visa required mean?",
    body: [
      "Visa-free: you can enter without applying for anything, usually for a limited number of days.",
      "Visa on arrival: you get the visa at the border, often for a fee.",
      "ETA: a short online travel authorisation you must get before you fly.",
      "e-Visa: a visa you apply for online before you travel.",
      "Visa required: you need to apply through an embassy or consulate before you go. Entry not allowed means the destination currently doesn't admit holders of your passport.",
    ],
    keywords: ["visa on arrival", "evisa", "eta", "required", "status", "meaning"],
  },
  {
    id: "visa-stay",
    topic: "visas",
    question: "Does the result check how long I'm staying?",
    body: [
      "Yes, when the allowed stay is known. Add your dates or a number of days, and the result tells you whether your stay fits. If we don't know the maximum stay for that rule, the result says so.",
    ],
    keywords: ["days", "dates", "length", "maximum", "stay"],
  },
  {
    id: "visa-official-only",
    topic: "visas",
    question: "What does “Official only” do?",
    body: [
      "On the list of destinations, “Official only” hides every rule that hasn't been checked against an official government source, so you only see results with a source and a date.",
    ],
    keywords: ["filter", "official", "verified"],
  },
  {
    id: "visa-rules-change",
    topic: "visas",
    question: "What happens if visa rules change after I book?",
    body: [
      "Each result shows when it was last checked. We update rules as we recheck sources, but changes can happen faster than any dataset.",
      "Check again a few weeks before you travel, and always confirm with the embassy or official website. Wayfar can't be responsible for refused entry or costs caused by changed rules.",
    ],
    keywords: ["changed", "booking", "update"],
  },
  {
    id: "visa-wrong",
    topic: "visas",
    question: "I think a visa result is wrong. What should I do?",
    body: [
      "Please tell us. Write to support with your passport, the destination, and a link to the official source that shows the right rule. We check every report.",
    ],
    keywords: ["wrong", "incorrect", "report", "mistake", "error"],
  },

  // Trips
  {
    id: "plan-trip",
    topic: "trips",
    question: "How do I plan a trip?",
    body: [
      "Go to My Trips and create a new trip with a destination and dates. Then work through the steps: how you're travelling there, organising the trip, and planning each day.",
      "The trip page also shows the entry requirements for your passport and destination.",
    ],
    links: [{ label: "Go to My Trips", href: routes.trips }],
    keywords: ["new trip", "create", "itinerary", "plan days"],
  },
  {
    id: "drafts",
    topic: "trips",
    question: "What is a draft trip?",
    body: [
      "A trip stays a draft until it has dates and you've finished planning it. Drafts are only visible to you in My Trips. They never appear on your profile, whatever visibility you chose.",
    ],
    keywords: ["draft", "unfinished", "hidden"],
  },
  {
    id: "trip-visibility",
    topic: "trips",
    question: "Who can see my trips?",
    body: [
      "You choose for each trip: Private (only you), Followers (people who follow you), or Public (anyone with your profile link).",
      "Documents and passport details are never shown, even on a public trip.",
    ],
    keywords: ["private", "public", "followers", "visibility", "share"],
  },
  {
    id: "journal-recap",
    topic: "trips",
    question: "What are the journal and recap?",
    body: [
      "During a trip, add journal entries and photos. When the trip is over, Wayfar puts them together into a recap of where you went. Others can see and like the recap if the trip's visibility allows it.",
    ],
    keywords: ["journal", "photos", "memories", "recap", "summary"],
  },
  {
    id: "saved",
    topic: "trips",
    question: "How does Saved work?",
    body: [
      "Tap the heart on a destination or place to save it for later. Everything you save is in Saved, where you can remove it again.",
    ],
    links: [{ label: "Open Saved", href: routes.saved }],
    keywords: ["heart", "bookmark", "favourite", "wishlist"],
  },
  {
    id: "companions",
    topic: "trips",
    question: "Can I invite friends to plan a trip with me?",
    body: [
      "Yes. Open the trip and choose Share, then invite people by email. Give each one edit access (they can change the plan and bookings) or view access (they can only look). They get an email with a link to join.",
      "Companions never see your documents or your travel profile. As the owner you can change someone's access or remove them at any time.",
    ],
    keywords: ["invite", "companion", "friend", "collaborate", "share", "together"],
  },
  {
    id: "offline",
    topic: "trips",
    question: "Can I use Wayfar without internet?",
    body: [
      "Not yet: Wayfar needs a connection. Before you travel, download the documents you'll need to your phone so you have them at the border.",
    ],
    keywords: ["offline", "no internet", "connection"],
  },
  {
    id: "delete-trip",
    topic: "trips",
    question: "What happens when I delete a trip?",
    body: [
      "The trip, its plan, bookings, journal, recap and every document and photo in it are deleted for good. This can't be undone.",
    ],
    keywords: ["remove", "delete"],
  },

  // Documents
  {
    id: "document-privacy",
    topic: "documents",
    question: "Who can see my passport and documents?",
    body: [
      "Only you. Documents are never shown to companions, on your profile or on public trips, and followers can't see them.",
      "Every file is checked for viruses and encrypted before it's stored. We log who opened or changed stored files, so access can be checked.",
    ],
    keywords: ["private", "secure", "encrypted", "passport", "safety", "security"],
  },
  {
    id: "documents-after-trip",
    topic: "documents",
    question: "What happens to my documents after the trip?",
    body: [
      "They're deleted the day after the trip's end date, so your passport scans and tickets aren't kept longer than needed. Two days before the trip ends, we email you a link to download anything you want to keep.",
      "The plan, bookings and journal stay. A finished trip opens on its journal, and it can't take new documents. Trips without dates keep their documents until you delete them.",
    ],
    keywords: ["delete", "deleted", "expire", "after trip", "keep", "download", "retention"],
  },
  {
    id: "file-types",
    topic: "documents",
    question: "What files can I upload?",
    body: [
      "Documents: PDF, JPG or PNG, up to 20 MB each, and PDFs up to 300 pages. Sort them into identity, flights, stays, tickets or other.",
      "Journal photos: JPG or PNG, up to 20 MB each.",
    ],
    keywords: ["upload", "pdf", "jpg", "png", "size", "limit", "format"],
  },
  {
    id: "upload-rejected",
    topic: "documents",
    question: "Why was my file rejected?",
    body: [
      "Usually because it's over 20 MB, isn't a PDF, JPG or PNG, is damaged, or is a PDF over 300 pages. Files that fail the virus check are also refused.",
      "Try exporting it again or making it smaller. Photos from a phone are often HEIC; save them as JPG first.",
    ],
    keywords: ["error", "failed", "upload", "heic", "too big", "virus"],
  },

  // Social
  {
    id: "profile",
    topic: "social",
    question: "What's on my public profile?",
    body: [
      "Your name, username, photo, the countries you've been to, and the trips you've made visible to followers or the public. Drafts and documents never show there.",
      "You can edit your profile in Settings.",
    ],
    keywords: ["profile", "username", "avatar", "photo", "countries"],
  },
  {
    id: "following",
    topic: "social",
    question: "How do following and the feed work?",
    body: [
      "Follow travellers to see their new trips and recaps in your feed. People who follow you see your trips that are set to Followers or Public.",
      "You can remove a follower from your followers list at any time.",
    ],
    links: [{ label: "Open your feed", href: routes.feed }],
    keywords: ["follow", "unfollow", "followers", "feed", "remove follower"],
  },
  {
    id: "likes-notifications",
    topic: "social",
    question: "What are likes and notifications?",
    body: [
      "Tap the heart on someone's trip or recap to like it; tap again to take it back. The bell shows when someone follows you or likes your trips.",
    ],
    keywords: ["like", "heart", "bell", "notifications"],
  },

  // Account
  {
    id: "forgot-password",
    topic: "account",
    question: "I forgot my password",
    body: [
      "On the login page choose “Forgot password” and enter your email. We send a link that works for 30 minutes.",
      "If you signed up with Google, just continue with Google instead.",
    ],
    links: [{ label: "Reset password", href: routes.forgotPassword }],
    keywords: ["reset", "password", "forgot", "link"],
  },
  {
    id: "cant-log-in",
    topic: "account",
    question: "Why can't I log in?",
    body: [
      "After 10 wrong passwords in a row we pause sign-in for that account for 15 minutes to keep it safe. Wait, or reset your password.",
      "If you haven't confirmed your email yet, we ask for the code after you log in, and you can send a new one from there.",
    ],
    keywords: ["locked", "login", "sign in", "too many attempts", "blocked"],
  },
  {
    id: "stay-logged-in",
    topic: "account",
    question: "How long do I stay logged in?",
    body: [
      "Until you close the browser. Tick “Keep me logged in” to stay signed in for 30 days on that device. Log out on shared computers.",
    ],
    keywords: ["session", "remember me", "logged out", "expired"],
  },
  {
    id: "delete-account",
    topic: "account",
    question: "How do I delete my account?",
    body: [
      "Go to Settings → Login & security → Delete account and confirm with your password. Your profile, trips, documents, photos, saved list and followers are deleted straight away. This can't be undone.",
      "Before you go, Download your data in the same dialog gives you a ZIP of everything in your account.",
      "Trips you shared stay with your companions: the first one who can edit becomes the owner, without your documents, journal and cover photo. Encrypted backups that may still hold your data are deleted within 30 days.",
    ],
    links: [{ label: "Open Settings", href: routes.settings }],
    keywords: ["close", "remove", "delete", "erase", "gdpr"],
  },
  {
    id: "my-data",
    topic: "account",
    question: "Can I get a copy of my data?",
    body: [
      `Yes. Email ${PRIVACY_EMAIL} from the address you use for Wayfar and we'll send you a copy within one month. You can also ask us to correct your data or stop using it for a purpose.`,
    ],
    links: [{ label: "Privacy policy", href: routes.privacy }],
    keywords: ["export", "download", "gdpr", "pdpa", "access", "rights"],
  },
  {
    id: "emails-cookies",
    topic: "account",
    question: "What emails and cookies does Wayfar use?",
    body: [
      "We only email you what the service needs, such as codes, password links and security notices. Trip tips and product news are off unless you turn on Marketing emails in Settings → Privacy.",
      "We use only the cookies needed to keep you logged in and safe. No advertising or tracking cookies.",
    ],
    links: [{ label: "Cookie policy", href: routes.cookies }],
    keywords: ["marketing", "newsletter", "unsubscribe", "cookies", "tracking"],
  },
];
