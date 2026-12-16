// Little keepsakes for Asma hidden in the tank: a message in a bottle that drifts down once a week,
// and a love pearl that grows inside the giant clam through each month and opens on the 29th.
import { WEDDING, loveStatus } from './love';

const DAY = 24 * 60 * 60 * 1000;
const KEY = 'my-little-ocean:keepsakes';

function read() {
  try {
    return JSON.parse(window.localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
function write(patch) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  } catch {
    // private mode: keepsakes just come back next visit
  }
}

// ---------- the message in a bottle ----------

/** Weeks since the wedding: a new bottle each week, starting the week they married. */
export const weekNumber = (now = new Date()) => Math.max(0, Math.floor((now - WEDDING) / (7 * DAY)));

export const bottleReadThisWeek = (now = new Date()) => read().bottleWeek === weekNumber(now);
export const markBottleRead = (now = new Date()) => write({ bottleWeek: weekNumber(now), bottles: (read().bottles || 0) + 1 });
export const bottlesFound = () => read().bottles || 0;

// One note a week, in order. Short, like something rolled up small enough to fit in a bottle.
export const BOTTLE_NOTES = [
  {
    en: 'If this bottle had to cross the whole ocean to reach you, it would. So would I.',
    bn: 'এই বোতলকে যদি পুরো সমুদ্র পার হয়ে তোমার কাছে আসতে হতো, আসত। আমিও আসতাম।',
  },
  {
    en: 'I tried to count the reasons I love you. I ran out of numbers before I ran out of reasons.',
    bn: 'তোমাকে কেন ভালোবাসি গুনতে বসেছিলাম। কারণ ফুরোনোর আগে সংখ্যা ফুরিয়ে গেল।',
  },
  {
    en: 'Some people look for treasure at the bottom of the sea. I already found mine, and she married me.',
    bn: 'অনেকে সমুদ্রের তলায় গুপ্তধন খোঁজে। আমি আমারটা পেয়ে গেছি, আর সে আমাকে বিয়েও করেছে।',
  },
  {
    en: 'Your laugh is my favourite sound in the whole world. Even better than the sea.',
    bn: 'তোমার হাসি পৃথিবীর সবচেয়ে প্রিয় শব্দ আমার কাছে। সমুদ্রের শব্দের চেয়েও সুন্দর।',
  },
  {
    en: 'When the day is heavy, remember: someone is thinking of you right now and smiling.',
    bn: 'দিনটা যখন ভারী লাগে, মনে রেখো: এই মুহূর্তে কেউ একজন তোমার কথা ভেবে হাসছে।',
  },
  {
    en: 'You make ordinary days feel like holidays. Thank you for this week, jaan.',
    bn: 'তুমি সাধারণ দিনগুলোকেও ছুটির দিনের মতো করে দাও। এই সপ্তাহের জন্য ধন্যবাদ, জান।',
  },
  {
    en: 'A tiny promise in a tiny bottle: I will always choose you. Every single day.',
    bn: 'ছোট্ট বোতলে ছোট্ট একটা প্রতিশ্রুতি: আমি সবসময় তোমাকেই বেছে নেব। প্রতিদিন।',
  },
  {
    en: 'The fish told me you looked beautiful today. I told them I already knew.',
    bn: 'মাছেরা বলল আজ তোমাকে খুব সুন্দর লাগছে। আমি বললাম, আমি তো জানিই।',
  },
  {
    en: 'Home is not a place for me any more. It is wherever you are.',
    bn: 'আমার কাছে বাড়ি এখন আর কোনো জায়গা না। তুমি যেখানে, সেটাই বাড়ি।',
  },
  {
    en: 'I hope this week was kind to you. If it wasn’t, come here and let me be kind to you instead.',
    bn: 'আশা করি এই সপ্তাহ তোমার ভালো গেছে। না গেলে, আমার কাছে এসো, আমি যত্ন করে রাখব।',
  },
  {
    en: 'Even the moon gets jealous of how you light up a room.',
    bn: 'তুমি ঘরটা যেভাবে আলো করে রাখো, তাতে চাঁদেরও হিংসা হয়।',
  },
  {
    en: 'Thank you for every cup of tea, every little message, every time you held my hand.',
    bn: 'প্রতিটা কাপ চা, প্রতিটা ছোট্ট মেসেজ, প্রতিবার হাত ধরার জন্য ধন্যবাদ।',
  },
  {
    en: 'If you are reading this, you just found a bottle. And I just found another reason to love you.',
    bn: 'তুমি এটা পড়ছ মানে একটা বোতল খুঁজে পেয়েছ। আর আমি পেলাম তোমাকে ভালোবাসার আরেকটা কারণ।',
  },
  {
    en: 'I love the version of me that I am with you. You made him.',
    bn: 'তোমার সাথে যে আমি, সেই আমাকে আমি খুব ভালোবাসি। ওকে তুমিই বানিয়েছ।',
  },
  {
    en: 'No matter how deep or far, my heart floats back to you every time.',
    bn: 'যত গভীর বা যত দূরেই হোক, আমার মন প্রতিবার ভেসে তোমার কাছেই ফিরে আসে।',
  },
  {
    en: 'Next weekend, let’s do something just for us. You choose, I’ll bring the snacks.',
    bn: 'সামনের ছুটিতে শুধু আমাদের দুজনের জন্য কিছু করি। তুমি ঠিক করো, নাস্তা আমি আনব।',
  },
];

export const bottleNoteFor = (now = new Date()) => BOTTLE_NOTES[weekNumber(now) % BOTTLE_NOTES.length];

// ---------- the love pearl ----------

/**
 * How grown this month's love pearl is (0..1). It starts small the day after each month-anniversary
 * and is fully grown, glowing, on the 29th itself.
 */
export function pearlStatus(now = new Date()) {
  const s = loveStatus(now);
  if (s.isMonthDay) {
    const opened = read().pearlOpened === s.months;
    return { size: 1, ready: !opened, opened, months: s.months, daysLeft: 0 };
  }
  const prev = new Date(s.next.getFullYear(), s.next.getMonth() - 1, 1);
  const prevDay = Math.min(WEDDING.getDate(), new Date(prev.getFullYear(), prev.getMonth() + 1, 0).getDate());
  const cycle = Math.max(1, Math.round((s.next - new Date(prev.getFullYear(), prev.getMonth(), prevDay)) / DAY));
  const size = Math.max(0.15, 1 - s.toNext / cycle);
  return { size, ready: false, opened: false, months: s.nextMonths, daysLeft: s.toNext };
}
export const markPearlOpened = (months) => write({ pearlOpened: months });

// What the pearl says when it opens, by month (the first year has its own; after that it cycles).
export const PEARL_NOTES = [
  { en: 'Every month with you grows something beautiful, just like this pearl.', bn: 'তোমার সাথে প্রতিটা মাস কিছু একটা সুন্দর গড়ে তোলে, ঠিক এই মুক্তার মতো।' },
  { en: 'A pearl begins as a tiny grain and becomes a treasure. So did we.', bn: 'মুক্তা শুরু হয় ছোট্ট একটা কণা থেকে, তারপর হয় অমূল্য। আমরাও তাই।' },
  { en: 'Slowly, quietly, layer by layer: that is how I keep falling for you.', bn: 'ধীরে ধীরে, চুপচাপ, স্তরে স্তরে: এভাবেই আমি বারবার তোমার প্রেমে পড়ি।' },
  { en: 'The ocean took a whole month to make this. You only took one smile to make me yours.', bn: 'সমুদ্রের এটা বানাতে পুরো এক মাস লেগেছে। আমাকে তোমার করতে তোমার লেগেছিল একটা হাসি।' },
  { en: 'Another month, another pearl, and my heart is still yours, all of it.', bn: 'আরেকটা মাস, আরেকটা মুক্তা, আর আমার মন এখনও পুরোটাই তোমার।' },
  { en: 'Keep this one close. It glows a little brighter every time you smile.', bn: 'এটা কাছে রেখো। তুমি হাসলে এটা আরও একটু উজ্জ্বল হয়।' },
];
export const pearlNoteFor = (months) => PEARL_NOTES[Math.max(0, months - 1) % PEARL_NOTES.length];

// ---------- the morning greeting ----------
const GREET_KEY = 'my-little-ocean:greet-day';
/** True the first time the tank is opened each day (and remembers it). */
export function firstVisitToday(now = new Date()) {
  const day = now.toDateString();
  try {
    if (window.localStorage.getItem(GREET_KEY) === day) return false;
    window.localStorage.setItem(GREET_KEY, day);
  } catch {
    // private mode: a greeting every visit is fine
  }
  return true;
}
