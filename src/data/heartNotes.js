import { seeded } from '../scene/reefLayout';
import { loveStatus } from './love';
import { occasionFor } from './loveNotes';
import { BIRTHDAY } from './birthday';

// Little notes from Saimun hidden in the daily love heart. Each day gets the next one from a shuffled
// order, so all of them are seen before any repeats; special days have their own.
const NOTES = [
  ['You found my heart. It was always yours anyway 💗', 'তুমি আমার মন খুঁজে পেলে। এটা তো সবসময় তোমারই ছিল 💗'],
  ['Hide-and-seek champion of the ocean: Asma 🏆', 'সাগরের লুকোচুরি চ্যাম্পিয়ন: আসমা 🏆'],
  ['This heart beats a little faster every time you smile.', 'তুমি হাসলে এই মন একটু বেশি জোরে ধুকপুক করে।'],
  ['I hid it, you found it. Just like you found your way into my heart.', 'আমি লুকালাম, তুমি খুঁজে পেলে। ঠিক যেমন তুমি আমার মনের পথ খুঁজে পেয়েছিলে।'],
  ['Today’s secret: I love you more than yesterday.', 'আজকের গোপন কথা: গতকালের চেয়ে আজ তোমাকে বেশি ভালোবাসি।'],
  ['If hearts could swim, mine would swim straight to you.', 'মন যদি সাঁতার কাটতে পারত, আমারটা সোজা তোমার কাছে যেত।'],
  ['You make every ordinary day feel like a holiday.', 'তুমি প্রতিটা সাধারণ দিনকে ছুটির দিনের মতো করে দাও।'],
  ['Thank you for being my home, Asma.', 'আমার ঘর হওয়ার জন্য ধন্যবাদ, আসমা।'],
  ['A little reminder: you are beautiful, inside and out.', 'ছোট্ট করে মনে করিয়ে দিই: তুমি ভেতরে-বাইরে সুন্দর।'],
  ['My favourite place in the world is next to you.', 'পৃথিবীতে আমার সবচেয়ে প্রিয় জায়গা তোমার পাশে।'],
  ['Found it! Now come and claim a real hug 🤗', 'পেয়ে গেছ! এবার এসে একটা সত্যিকারের জড়িয়ে ধরা নিয়ে যাও 🤗'],
  ['Every fish in this tank knows my secret: I adore you.', 'এই ট্যাংকের প্রতিটা মাছ আমার গোপন কথা জানে: তোমাকে খুব ভালোবাসি।'],
  ['You are my answered prayer. Alhamdulillah for you.', 'তুমি আমার কবুল হওয়া দোয়া। তোমার জন্য আলহামদুলিল্লাহ।'],
  ['Smile, my love. Somebody is thinking of you right now.', 'হাসো, প্রিয়। এই মুহূর্তে কেউ একজন তোমার কথা ভাবছে।'],
  ['I would hide a thousand hearts just to see you find them.', 'তোমার খুঁজে পাওয়া দেখার জন্য আমি হাজারটা মন লুকিয়ে রাখতে পারি।'],
  ['You are the lily of my life 🌸', 'তুমি আমার জীবনের লিলি 🌸'],
  ['Whatever today brings, remember: we are a team.', 'আজ যা-ই আসুক, মনে রেখো: আমরা একসাথে।'],
  ['Your laugh is my favourite sound in the whole world.', 'তোমার হাসি পুরো পৃথিবীতে আমার সবচেয়ে প্রিয় শব্দ।'],
  ['I still get butterflies when I see you 🦋', 'তোমাকে দেখলে এখনো আমার মনে প্রজাপতি ওড়ে 🦋'],
  ['Thank you for every cup of tea and every kind word.', 'প্রতিটা কাপ চা আর প্রতিটা মিষ্টি কথার জন্য ধন্যবাদ।'],
  ['You are stronger than you know, and loved more than you know.', 'তুমি যতটা জানো তার চেয়ে বেশি শক্ত, আর যতটা জানো তার চেয়ে বেশি ভালোবাসা পাও।'],
  ['Let’s make today a happy memory together.', 'চলো আজকের দিনটা একসাথে একটা সুন্দর স্মৃতি বানাই।'],
  ['If I had a pearl for every time I thought of you, this ocean would be full.', 'তোমার কথা যতবার ভাবি ততটা মুক্তা থাকলে এই সাগর ভরে যেত।'],
  ['You make me want to be a better man.', 'তুমি আমাকে আরও ভালো মানুষ হতে ইচ্ছা করাও।'],
  ['Our story is my favourite story.', 'আমাদের গল্পটাই আমার সবচেয়ে প্রিয় গল্প।'],
  ['Rest a little today. You deserve it, my queen 👑', 'আজ একটু বিশ্রাম নাও। তুমি এটা পাওয়ার যোগ্য, আমার রানি 👑'],
  ['Even the clownfish are jealous of how cute you are.', 'তুমি এত কিউট যে ক্লাউনফিশরাও হিংসা করে।'],
  ['You are my peace in a noisy world.', 'কোলাহলের পৃথিবীতে তুমি আমার শান্তি।'],
  ['One heart found, one heart full. Mine 💞', 'একটা মন পাওয়া গেল, একটা মন ভরে গেল। আমারটা 💞'],
  ['I love the way you care for everyone around you.', 'তুমি সবার যেভাবে যত্ন নাও, সেটা আমার খুব ভালো লাগে।'],
  ['Wherever you are, my dua is with you.', 'তুমি যেখানেই থাকো, আমার দোয়া তোমার সাথে।'],
  ['You light up rooms. And aquariums. And my heart.', 'তুমি ঘর আলো করো। অ্যাকুরিয়ামও। আর আমার মনও।'],
  ['Tonight, let’s look at the moon together 🌙', 'আজ রাতে চলো একসাথে চাঁদ দেখি 🌙'],
  ['You make our little family feel like the whole world.', 'তুমি আমাদের ছোট্ট সংসারটাকে পুরো পৃথিবীর মতো করে দাও।'],
  ['Thank you for choosing me. I choose you, every day.', 'আমাকে বেছে নেওয়ার জন্য ধন্যবাদ। আমি প্রতিদিন তোমাকেই বেছে নিই।'],
  ['A heart a day keeps the sadness away 💗', 'দিনে একটা মন, দূরে থাকে মন খারাপ 💗'],
  ['I’m proud of you. Always have been, always will be.', 'তোমাকে নিয়ে আমি গর্বিত। সবসময় ছিলাম, সবসময় থাকব।'],
  ['You are my best friend and my favourite person.', 'তুমি আমার সবচেয়ে কাছের বন্ধু আর সবচেয়ে প্রিয় মানুষ।'],
  ['Close your eyes for a second. That warm feeling? That’s me hugging you.', 'এক মুহূর্ত চোখ বন্ধ করো। ওই উষ্ণ অনুভূতিটা? ওটা আমি তোমাকে জড়িয়ে ধরছি।'],
  ['Same time tomorrow? I’ll hide another one 😉', 'কাল আবার এই সময়ে? আরেকটা লুকিয়ে রাখব 😉'],
];

const SPECIAL = {
  birthday: ['Happy birthday, my love! The biggest heart in the ocean is yours today 🎂💗', 'শুভ জন্মদিন, প্রিয়! আজ সাগরের সবচেয়ে বড় মনটা তোমার 🎂💗'],
  monthDay: ['Happy monthly anniversary! One more month of loving you, and the coral grew a new bloom 💞', 'শুভ মাসিক বার্ষিকী! তোমাকে ভালোবাসার আরও একটা মাস, আর প্রবালে একটা নতুন ফুল ফুটেছে 💞'],
  yearDay: ['Happy anniversary, my wife! Another year of us, and a golden bloom on our coral 💍', 'শুভ বিবাহবার্ষিকী, আমার বউ! আমাদের আরও একটা বছর, আর প্রবালে একটা সোনালি ফুল 💍'],
  eid: ['Eid Mubarak, my love! This heart comes with salami 😄💗', 'ঈদ মোবারক, প্রিয়! এই মনের সাথে সালামিও আছে 😄💗'],
};

// A fixed shuffle of the notes, so the order is the same on every device.
const ORDER = (() => {
  const idx = NOTES.map((_, i) => i);
  const rnd = seeded(2911);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
})();

/** Today's heart note: { en, bn, special }. */
export function heartNoteFor(date = new Date()) {
  const love = loveStatus(date);
  let pair = null;
  let special = false;
  if (date.getMonth() === BIRTHDAY.month && date.getDate() === BIRTHDAY.day) pair = SPECIAL.birthday;
  else if (love.isYearDay) pair = SPECIAL.yearDay;
  else if (love.isMonthDay) pair = SPECIAL.monthDay;
  else if (occasionFor(date)?.text?.startsWith('Eid')) pair = SPECIAL.eid;
  if (pair) special = true;
  else pair = NOTES[ORDER[love.days % NOTES.length]];
  return { en: pair[0], bn: pair[1], special };
}

// ---------- found hearts, kept on this device ----------
const KEY = 'my-little-ocean:hearts';
const pad = (n) => String(n).padStart(2, '0');
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function readHearts() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    return { found: v.found || {} };
  } catch {
    return { found: {} };
  }
}

export function markHeartFound(key = todayKey()) {
  const v = readHearts();
  if (v.found[key]) return Object.keys(v.found).length;
  v.found[key] = Date.now();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // private mode: it just won't be remembered
  }
  return Object.keys(v.found).length;
}

export const heartFoundToday = () => !!readHearts().found[todayKey()];
