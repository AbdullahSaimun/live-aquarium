import { seeded } from '../scene/reefLayout';
import { BIRTHDAY } from './birthday';

// Asma's favourite flower is the lilium (lily). Every day she gets one lily and one other flower,
// each with its meaning; on her birthday, a whole bouquet of lilies.
//
// Lily `shape`: star (wide open), bowl (cupped, upward), trumpet (long and narrow), turkscap (petals
// curled back). Colours: petal, tip (towards the petal tip), throat (centre), spots (or null).
export const LILIES = [
  {
    id: 'stargazer',
    en: 'Stargazer lily',
    bn: 'স্টারগেজার লিলি',
    shape: 'star',
    petal: '#ff5c9a',
    tip: '#ffd6e6',
    throat: '#fff1f6',
    spots: '#9c1050',
    meaning: { en: 'joy and big dreams', bn: 'আনন্দ আর বড় স্বপ্ন' },
  },
  {
    id: 'casablanca',
    en: 'Casa Blanca lily',
    bn: 'কাসা ব্লাঙ্কা লিলি',
    shape: 'star',
    petal: '#ffffff',
    tip: '#f4fbf2',
    throat: '#e9f7c9',
    spots: null,
    meaning: { en: 'purity and celebration', bn: 'পবিত্রতা আর উৎসব' },
  },
  {
    id: 'tiger',
    en: 'Tiger lily',
    bn: 'টাইগার লিলি',
    shape: 'turkscap',
    petal: '#ff7a1f',
    tip: '#ffb15c',
    throat: '#ffd27a',
    spots: '#3a1a0a',
    meaning: { en: 'confidence and courage', bn: 'আত্মবিশ্বাস আর সাহস' },
  },
  {
    id: 'easter',
    en: 'Easter lily',
    bn: 'ইস্টার লিলি',
    shape: 'trumpet',
    petal: '#ffffff',
    tip: '#fbfbf4',
    throat: '#d9f0a8',
    spots: null,
    meaning: { en: 'hope and new beginnings', bn: 'আশা আর নতুন শুরু' },
  },
  {
    id: 'asiaticYellow',
    en: 'Yellow Asiatic lily',
    bn: 'হলুদ এশিয়াটিক লিলি',
    shape: 'bowl',
    petal: '#ffd21f',
    tip: '#fff08a',
    throat: '#ffb000',
    spots: '#a35a00',
    meaning: { en: 'happiness and thankfulness', bn: 'খুশি আর কৃতজ্ঞতা' },
  },
  {
    id: 'martagon',
    en: 'Martagon lily',
    bn: 'মার্টাগন লিলি',
    shape: 'turkscap',
    petal: '#d66aa8',
    tip: '#f0a6cf',
    throat: '#f7d0e5',
    spots: '#6a1f4a',
    meaning: { en: 'gentle elegance', bn: 'কোমল সৌন্দর্য' },
  },
  {
    id: 'madonna',
    en: 'Madonna lily',
    bn: 'ম্যাডোনা লিলি',
    shape: 'trumpet',
    petal: '#fffdf6',
    tip: '#ffffff',
    throat: '#ffe48a',
    spots: null,
    meaning: { en: 'grace and kindness', bn: 'মাধুর্য আর দয়া' },
  },
  {
    id: 'asiaticOrange',
    en: 'Orange Asiatic lily',
    bn: 'কমলা এশিয়াটিক লিলি',
    shape: 'bowl',
    petal: '#ff8a1a',
    tip: '#ffc36b',
    throat: '#ff6a00',
    spots: '#7a2a00',
    meaning: { en: 'warmth and passion', bn: 'উষ্ণতা আর ভালোবাসার টান' },
  },
  {
    id: 'sorbonne',
    en: 'Sorbonne lily',
    bn: 'সরবোন লিলি',
    shape: 'star',
    petal: '#f75f97',
    tip: '#ffffff',
    throat: '#ffe3ee',
    spots: '#b5175a',
    meaning: { en: 'love and admiration', bn: 'ভালোবাসা আর মুগ্ধতা' },
  },
  {
    id: 'blackout',
    en: 'Black Out lily',
    bn: 'ব্ল্যাক আউট লিলি',
    shape: 'bowl',
    petal: '#a3122e',
    tip: '#d9334f',
    throat: '#4a0612',
    spots: null,
    meaning: { en: 'deep, forever love', bn: 'গভীর, চিরদিনের ভালোবাসা' },
  },
];

// Other flowers. `look` drives the painter in ui/flowers/Flower.jsx; `months` (0 = January) limits
// seasonal flowers to their season.
export const FLOWERS = [
  { id: 'rose', en: 'Rose', bn: 'গোলাপ', look: 'rose', color: '#e8324f', color2: '#ff7b8f', center: '#a3122e', meaning: { en: 'love', bn: 'ভালোবাসা' } },
  { id: 'shapla', en: 'Water lily (Shapla)', bn: 'শাপলা', look: 'lotus', color: '#ffffff', color2: '#ffd1e4', center: '#ffd21f', meaning: { en: 'purity — the national flower of Bangladesh', bn: 'পবিত্রতা — বাংলাদেশের জাতীয় ফুল' } },
  { id: 'beli', en: 'Arabian jasmine (Beli)', bn: 'বেলি', look: 'cluster', color: '#ffffff', color2: '#f2f7ee', center: '#f6e9a8', meaning: { en: 'sweetness and devotion', bn: 'মিষ্টতা আর একনিষ্ঠতা' } },
  { id: 'rajanigandha', en: 'Tuberose (Rajanigandha)', bn: 'রজনীগন্ধা', look: 'spike', color: '#ffffff', color2: '#f3f0e2', center: '#e8f0d0', meaning: { en: 'the sweet scent of a night', bn: 'রাতের মিষ্টি সুবাস' } },
  { id: 'shiuli', en: 'Night jasmine (Shiuli)', bn: 'শিউলি', look: 'cluster', color: '#ffffff', color2: '#ffffff', center: '#ff8a00', months: [7, 8, 9, 10], meaning: { en: 'autumn mornings and gentle love', bn: 'শরতের সকাল আর কোমল ভালোবাসা' } },
  { id: 'krishnachura', en: 'Flame tree (Krishnachura)', bn: 'কৃষ্ণচূড়া', look: 'petals5', color: '#ff3d1f', color2: '#ff7a3d', center: '#ffd27a', months: [2, 3, 4, 5], meaning: { en: 'fiery joy', bn: 'জ্বলজ্বলে আনন্দ' } },
  { id: 'kadam', en: 'Kadam', bn: 'কদম', look: 'ball', color: '#ffcf3a', color2: '#ffffff', center: '#ff9a1a', months: [5, 6, 7], meaning: { en: 'the first rain of the monsoon', bn: 'বর্ষার প্রথম বৃষ্টি' } },
  { id: 'joba', en: 'Hibiscus (Joba)', bn: 'জবা', look: 'hibiscus', color: '#e8102e', color2: '#ff5a6a', center: '#ffd21f', meaning: { en: 'delicate beauty', bn: 'কোমল সৌন্দর্য' } },
  { id: 'gada', en: 'Marigold (Gada)', bn: 'গাঁদা', look: 'pompom', color: '#ff9a00', color2: '#ffc93a', center: '#ff7a00', months: [10, 11, 0, 1, 2], meaning: { en: 'warmth and good wishes', bn: 'উষ্ণতা আর শুভকামনা' } },
  { id: 'sunflower', en: 'Sunflower', bn: 'সূর্যমুখী', look: 'disc', color: '#ffc21f', color2: '#ffde6a', center: '#5a3410', meaning: { en: 'loyalty and sunshine', bn: 'বিশ্বস্ততা আর রোদ্দুর' } },
  { id: 'tulip', en: 'Tulip', bn: 'টিউলিপ', look: 'tulip', color: '#ff4f7a', color2: '#ff9ab4', center: '#ffd21f', meaning: { en: 'perfect love', bn: 'নিখুঁত ভালোবাসা' } },
  { id: 'daisy', en: 'Daisy', bn: 'ডেইজি', look: 'daisy', color: '#ffffff', color2: '#fff6f8', center: '#ffcf1f', meaning: { en: 'innocence and cheer', bn: 'সরলতা আর হাসিখুশি' } },
  { id: 'padma', en: 'Lotus (Padma)', bn: 'পদ্ম', look: 'lotus', color: '#ff8ab8', color2: '#ffd6e8', center: '#ffd21f', meaning: { en: 'a pure heart', bn: 'নির্মল মন' } },
  { id: 'orchid', en: 'Orchid', bn: 'অর্কিড', look: 'orchid', color: '#c86bff', color2: '#f2d6ff', center: '#ffe14a', meaning: { en: 'rare beauty', bn: 'বিরল সৌন্দর্য' } },
  { id: 'lavender', en: 'Lavender', bn: 'ল্যাভেন্ডার', look: 'spike', color: '#9a7bff', color2: '#c3b0ff', center: '#7a5ae0', meaning: { en: 'calm and devotion', bn: 'প্রশান্তি আর ভক্তি' } },
  { id: 'cherry', en: 'Cherry blossom', bn: 'চেরি ফুল', look: 'petals5', color: '#ffc4d8', color2: '#fff0f5', center: '#e85a8a', months: [1, 2, 3], meaning: { en: 'the beauty of every moment', bn: 'প্রতিটি মুহূর্তের সৌন্দর্য' } },
  { id: 'forgetmenot', en: 'Forget-me-not', bn: 'ফরগেট-মি-নট', look: 'petals5', color: '#5ea8ff', color2: '#a8d0ff', center: '#ffe14a', meaning: { en: 'remember me always', bn: 'আমাকে সবসময় মনে রেখো' } },
  { id: 'peony', en: 'Peony', bn: 'পিওনি', look: 'rose', color: '#ff9ac2', color2: '#ffd6e6', center: '#ff6fa0', meaning: { en: 'a happy life together', bn: 'একসাথে সুখী জীবন' } },
  { id: 'carnation', en: 'Carnation', bn: 'কার্নেশন', look: 'pompom', color: '#ff6f9a', color2: '#ffc0d3', center: '#e8325f', meaning: { en: 'a love that stays', bn: 'যে ভালোবাসা থেকে যায়' } },
  { id: 'chandramallika', en: 'Chrysanthemum', bn: 'চন্দ্রমল্লিকা', look: 'daisy', color: '#ffd84a', color2: '#fff0a8', center: '#ffb000', months: [10, 11, 0, 1], meaning: { en: 'joy and long life', bn: 'আনন্দ আর দীর্ঘ জীবন' } },
  { id: 'bokul', en: 'Bokul', bn: 'বকুল', look: 'cluster', color: '#fff6d8', color2: '#ffffff', center: '#d9b86a', meaning: { en: 'a fragrance that lasts', bn: 'যে সুবাস থেকে যায়' } },
  { id: 'champa', en: 'Champa', bn: 'চাঁপা', look: 'petals5', color: '#ffe8a3', color2: '#fff6d6', center: '#ffcf4a', meaning: { en: 'a sweet, quiet joy', bn: 'মিষ্টি, শান্ত আনন্দ' } },
  { id: 'kathgolap', en: 'Frangipani (Kathgolap)', bn: 'কাঠগোলাপ', look: 'pinwheel', color: '#ffffff', color2: '#fffaf0', center: '#ffd21f', meaning: { en: 'devotion and new life', bn: 'ভক্তি আর নতুন জীবন' } },
  { id: 'palash', en: 'Palash', bn: 'পলাশ', look: 'petals5', color: '#ff5a1a', color2: '#ff9a3d', center: '#3a2a1a', months: [0, 1, 2, 3], meaning: { en: 'the colours of spring', bn: 'বসন্তের রং' } },
];

// A little note from Saimun that ties the day's lily to Asma. {lily} is filled in with its name.
const NOTES = [
  ['Like this {lily}, you make every morning brighter.', 'এই {lily}-এর মতো তুমি প্রতিটা সকাল উজ্জ্বল করো।'],
  ['A {lily} for my Asma, the most beautiful flower in my life.', 'আমার আসমার জন্য একটা {lily}, আমার জীবনের সবচেয়ে সুন্দর ফুল।'],
  ['I picked this {lily} because it smiled like you.', 'এই {lily}-টা তুললাম কারণ ওটা তোমার মতো হাসছিল।'],
  ['Even a {lily} looks shy next to you.', 'তোমার পাশে একটা {lily}-ও লজ্জা পায়।'],
  ['Every petal of this {lily} is a "thank you" for loving me.', 'এই {lily}-র প্রতিটা পাপড়ি আমাকে ভালোবাসার জন্য একটা "ধন্যবাদ"।'],
  ['A {lily} opens slowly, the way my heart opened to you.', 'একটা {lily} ধীরে ধীরে ফোটে, যেমন আমার মন তোমার জন্য খুলেছিল।'],
  ['Today’s {lily} carries one wish: that you smile all day.', 'আজকের {lily} একটাই ইচ্ছা নিয়ে এসেছে: তুমি সারাদিন হাসবে।'],
  ['If I could, I would fill our home with {lily} flowers for you.', 'পারলে তোমার জন্য আমাদের ঘর {lily} দিয়ে ভরে দিতাম।'],
  ['This {lily} smells sweet, but your hugs are sweeter.', 'এই {lily}-র গন্ধ মিষ্টি, কিন্তু তোমার জড়িয়ে ধরা আরও মিষ্টি।'],
  ['A {lily} for the girl who makes my world bloom.', 'যে মেয়েটা আমার পৃথিবী ফুটিয়ে তোলে, তার জন্য একটা {lily}।'],
  ['Lilies are your favourite, and you are mine. Here is a {lily}.', 'লিলি তোমার প্রিয় ফুল, আর তুমি আমার প্রিয়। নাও, একটা {lily}।'],
  ['May your day be as soft and bright as this {lily}.', 'তোমার দিনটা এই {lily}-র মতো কোমল আর উজ্জ্বল হোক।'],
  ['One {lily} today, and all my love every day.', 'আজ একটা {lily}, আর প্রতিদিন আমার সব ভালোবাসা।'],
  ['I watered this {lily} with a little prayer for you.', 'তোমার জন্য একটা ছোট্ট দোয়া দিয়ে এই {lily}-তে পানি দিয়েছি।'],
  ['A {lily} to say: I am proud of you, always.', 'একটা {lily} বলার জন্য: তোমাকে নিয়ে আমি সবসময় গর্বিত।'],
  ['Wherever you go today, take this {lily} in your heart.', 'আজ যেখানেই যাও, এই {lily}-টা মনে রেখো।'],
];

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const lilyById = (id) => LILIES.find((l) => l.id === id) || LILIES[0];
export const flowerById = (id) => FLOWERS.find((f) => f.id === id) || lilyById(id);

export const isBirthday = (d) => d.getMonth() === BIRTHDAY.month && d.getDate() === BIRTHDAY.day;

/** Today's lily and other flower, the note, and whether it is a special day. Same all day. */
export function flowerForDay(date = new Date()) {
  const index = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() + 6 * 3600000) / DAY);
  const month = date.getMonth();
  let lilyStep = index * 3; // steps through all ten lilies, in a mixed order
  const md = (month + 1) * 100 + date.getDate();
  let flower;
  let special = null;
  if (isBirthday(date)) {
    flower = LILIES[(index * 3 + 5) % LILIES.length]; // her birthday: lilies only
    special = 'birthday';
  } else if (md === 214) {
    flower = flowerById('rose');
    special = 'valentine';
  } else if (md === 326 || md === 1216) {
    flower = flowerById('shapla');
    special = 'national';
  } else {
    // This month's flowers in a shuffled order, one a day: in season, and no repeats for weeks.
    const list = FLOWERS.filter((f) => !f.months || f.months.includes(month));
    const rnd = seeded(date.getFullYear() * 12 + month + 101);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    flower = list[(date.getDate() - 1) % list.length];
    // When the month's list wraps and its length lines up with the ten lilies, shift the lily so no
    // lily + flower pair repeats within the month.
    if (list.length % LILIES.length === 0 && date.getDate() > list.length) lilyStep += 1;
  }
  const lily = LILIES[lilyStep % LILIES.length];
  const note = NOTES[index % NOTES.length];
  return {
    key: dayKey(date),
    lily,
    flower,
    special,
    note: { en: note[0].replace('{lily}', lily.en), bn: note[1].replace('{lily}', lily.bn) },
  };
}

// The bouquet on her birthday: eight different lilies.
export const BOUQUET = ['stargazer', 'casablanca', 'tiger', 'easter', 'asiaticYellow', 'sorbonne', 'madonna', 'blackout'].map(lilyById);
// A florist's companions tucked between the lilies: red roses, soft peonies, an orchid, a tulip,
// and little sprigs of jasmine and forget-me-nots.
export const BOUQUET_EXTRAS = ['rose', 'rose', 'peony', 'peony', 'rose', 'rose', 'orchid', 'tulip', 'forgetmenot', 'beli'].map(flowerById);

// ---------- the vase: every flower she has received, kept on this device ----------
const KEY = 'my-little-ocean:flowers';

export function readVase() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    return { entries: v.entries || [], bouquets: v.bouquets || [], seen: v.seen || '' };
  } catch {
    return { entries: [], bouquets: [], seen: '' };
  }
}

function writeVase(v) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // private mode: it just won't be kept
  }
}

/** Marks today's flowers as seen (so the button stops glowing). */
export function markSeen(key = dayKey()) {
  const v = readVase();
  if (v.seen === key) return;
  writeVase({ ...v, seen: key });
}

/** Puts a day's flowers in the vase; returns false if they are already there. */
export function keepFlowers(day) {
  const v = readVase();
  if (v.entries.some((e) => e.date === day.key)) return false;
  writeVase({ ...v, entries: [...v.entries, { date: day.key, lily: day.lily.id, flower: day.flower.id }] });
  return true;
}

export function keepBouquet(age, date = new Date()) {
  const v = readVase();
  const key = dayKey(date);
  if (v.bouquets.some((b) => b.date === key)) return false;
  writeVase({ ...v, bouquets: [...v.bouquets, { date: key, age }] });
  return true;
}
