import { useSyncExternalStore } from 'react';
import { SPECIES, PERSONALITIES, PERSONALITY_IDS, NAMES } from '../data/species';
import { loadSave, writeSave, clearSave } from './persistence';
import { world, spawnPellet, activePellets, clearPellets, queueEffect } from '../sim/world';
import { playSound } from '../audio/sounds';
import { allFacts } from '../data/factsBn';
import { startVisit, snackSpot } from '../sim/asmaBrain';
import { startShark, sendSharkAway, SHARK_HITS } from '../sim/sharkBrain';
import { CREATURES, CREATURE_IDS } from '../data/creatures';
import { creatureInfo } from '../data/factsBn';
import { startVisitor, visitorActive, RARE_KINDS } from '../sim/visitors';
import { startSub, driveSub, sendSubHome, subActive, summonSub } from '../sim/submarine';
import { tickWeather, startRain } from '../sim/weather';
import { isFullMoon, hasEvent, oceanDate } from '../data/oceanCalendar';
import { phaseFor, PHASE_LIGHT } from './daylight';
import { birthdayStatus, BIRTHDAY_LINES, bnNumber } from '../data/birthday';
import { DECOR, decorText } from '../data/decor';

export const MAX_FISH = 10;
export const HUNGER_RATE = 1 / 200; // per second, before personality appetite
const FULL_DECAY = 1 / 75; // fullness drains per second
const PELLET_FULLNESS = 0.34; // ~3 pellets fill a fish up
const GROWTH_PER_PELLET = 0.05;
const AFFECTION_PER_PELLET = 0.05;
export const FLIP_TIME = 0.7;
export const LOOP_TIME = 0.9;
const COLOR_UNLOCKS = [0.5, 1]; // growth milestones that unlock palette 1 and 2
// Starvation: once hunger is maxed out, health drains; at zero health the fish dies.
const HEALTH_DRAIN = 1 / 600; // ~10 minutes of play while starving
const HEALTH_REGEN = 1 / 90; // recovers while not starving
const HEALTH_PER_PELLET = 0.25;
const OFFLINE_HUNGER_RATE = 1 / 1800; // away from the app: fully hungry after ~30 minutes
const OFFLINE_HEALTH_DRAIN = 1 / (12 * 3600); // then ~12 more hours without food is fatal

let uid = 0;
const newId = () => `f${Date.now().toString(36)}${(uid++).toString(36)}`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function usedNames(fish) {
  return new Set(fish.map((f) => f.name));
}

function freshName(fish) {
  const used = usedNames(fish);
  const free = NAMES.filter((n) => !used.has(n));
  return free.length ? pick(free) : `${pick(NAMES)} ${fish.length + 1}`;
}

export function createFish(fish, species, overrides = {}) {
  return {
    id: newId(),
    name: freshName(fish),
    species,
    personality: pick(PERSONALITY_IDS),
    colorIdx: 0,
    unlocked: 1,
    growth: 0.3 + Math.random() * 0.12,
    affection: 0.1,
    hunger: 0.55 + Math.random() * 0.25,
    fullness: 0,
    babies: 0,
    health: 1,
    snacks: 0,
    born: Date.now(),
    mood: 'happy',
    ...overrides,
  };
}

// `remembered` holds lost fish, so new fish don't reuse their names.
function starterFish(remembered = []) {
  const fish = [];
  const starters = ['clownfish', 'blueTang', 'yellowTang', 'angelfish', 'betta', 'batfish'];
  for (const s of starters) fish.push(createFish([...fish, ...remembered], s));
  return fish;
}

// Species that join older tanks as new neighbours, once each, while there is room.
const NEWCOMERS = { batfish: '🦇', pufferfish: '🐡' };
const NEWCOMER_ROOM = 8;
const freshStats = () => ({ pellets: 0, births: 0, arrived: { batfish: true }, stickers: {} });

function sanitizeFish(f) {
  if (!SPECIES[f.species]) return null;
  const clamp = (v, d) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
  const growth = clamp(f.growth, 0.4);
  const earned = 1 + COLOR_UNLOCKS.filter((m) => growth >= m).length;
  return {
    ...createFish([], f.species),
    ...f,
    growth,
    affection: clamp(f.affection, 0.1),
    hunger: clamp(f.hunger, 0.5),
    fullness: clamp(f.fullness, 0),
    health: clamp(f.health, 1),
    snacks: Number.isFinite(f.snacks) ? f.snacks : 0,
    unlocked: Math.max(earned, Math.min(3, f.unlocked | 0)),
    colorIdx: Number.isInteger(f.colorIdx) && f.colorIdx < 3 ? f.colorIdx : 0,
    mood: 'happy',
  };
}

function memoryOf(f, died = Date.now()) {
  return {
    id: f.id,
    name: f.name,
    species: f.species,
    colorIdx: f.colorIdx,
    growth: f.growth,
    affection: f.affection,
    snacks: f.snacks,
    born: f.born,
    died: Math.max(f.born || died, died),
  };
}

function initialState() {
  const save = loadSave();
  const base = {
    fish: [],
    memorial: [],
    lostWhileAway: [],
    selectedId: null,
    followId: null, // the fish the camera is swimming alongside
    panel: null,
    toasts: [],
    lanternOn: false,
    keepsake: null, // 'bottle' | 'pearl' while its card is open
    keepsakeVersion: 0,
    settings: {
      showNames: false, // names show on the tapped fish; a setting brings them all back
      calmUi: true, // the buttons fade after a few quiet seconds
      calmMode: false,
      factLang: 'bn',
      sound: true,
      asmaVisits: true,
      sharkVisits: true,
      visitors: true,
      tankTime: 'auto',
      infoCards: true,
      fishTalk: true,
      observeMode: false,
      hungryFish: false, // off: fish never beg or starve, but still eat food you give them
      oceanSounds: true,
      music: false,
      volume: 0.6,
      lilyTheme: true,
    },
    asma: { visible: false, phase: 'idle', line: '', restUntil: 0, missUntil: 0 },
    shark: { visible: false, hitsLeft: 0 },
    stats: freshStats(),
    creatureId: null,
    newcomers: [],
    hintDismissed: false,
    subDriving: false,
    subLight: true,
    version: 0,
  };
  if (!save) return { ...base, fish: starterFish() };

  // Catch up on the time spent away: tummies empty, hunger grows, and long neglect costs health.
  const now = Date.now();
  // In Observe mode time stands still for hunger, even while the app is closed.
  const awaySec = save.settings?.observeMode ? 0 : Math.max(0, (now - (save.savedAt || now)) / 1000);
  // With hungry fish off, being away only empties tummies; nobody gets hungrier or weaker.
  const hungerOn = !!save.settings?.hungryFish;
  const memorial = Array.isArray(save.memorial) ? save.memorial : [];
  const alive = [];
  const lost = [];
  for (const f of save.fish.map(sanitizeFish).filter(Boolean).slice(0, MAX_FISH)) {
    f.fullness = Math.max(0, f.fullness - awaySec * FULL_DECAY);
    const hunger = hungerOn ? f.hunger + awaySec * OFFLINE_HUNGER_RATE : 0;
    if (!hungerOn) f.health = Math.max(f.health, 0.6);
    if (hunger > 1) f.health -= ((hunger - 1) / OFFLINE_HUNGER_RATE) * OFFLINE_HEALTH_DRAIN;
    f.hunger = Math.min(1, hunger);
    if (f.health <= 0) {
      // Health hit zero |health| / drain seconds ago.
      const agoSec = Math.min(awaySec, -f.health / OFFLINE_HEALTH_DRAIN);
      memorial.push(memoryOf(f, now - agoSec * 1000));
      lost.push(f.name);
    } else {
      alive.push(f);
    }
  }
  const neverPlayed = !alive.length && !memorial.length;
  const stats = { ...base.stats, ...(save.stats || {}) };
  stats.arrived = { ...(save.stats?.arrived || {}) };
  if (save.stats?.batfishArrived) stats.arrived.batfish = true;
  stats.stickers = { ...(save.stats?.stickers || {}) };
  // Species added after this tank was started move in as new neighbours, once each.
  const newcomers = [];
  for (const species of Object.keys(NEWCOMERS)) {
    if (stats.arrived[species]) continue;
    if (alive.some((f) => f.species === species)) stats.arrived[species] = true;
    else if (alive.length && alive.length < NEWCOMER_ROOM) {
      const fish = createFish([...alive, ...memorial], species);
      alive.push(fish);
      newcomers.push(fish);
      stats.arrived[species] = true;
    }
  }
  return {
    ...base,
    fish: neverPlayed ? starterFish() : alive,
    memorial,
    lostWhileAway: lost,
    newcomers,
    // The 2026 calm redesign turns name tags off once for saves made before it; after that the
    // setting is the player's again.
    settings: { ...base.settings, ...(save.settings || {}), ...(save.settings?.calmUi === undefined ? { showNames: false, calmUi: true } : {}) },
    stats,
    hintDismissed: !!save.hintDismissed,
  };
}

const state = initialState();
// Start in the right light, so a night visit doesn't fade in from daytime.
world.observe = !!state.settings.observeMode;
world.hungerOn = !!state.settings.hungryFish;
state.daylight = phaseFor(state.settings.tankTime);
world.light = world.lightTarget = PHASE_LIGHT[state.daylight].light;
world.dusk = world.duskTarget = PHASE_LIGHT[state.daylight].dusk;
state.party = world.party = birthdayStatus().phase === 'today';
const listeners = new Set();

export function getState() {
  return state;
}

export function emit() {
  state.version++;
  listeners.forEach((l) => l());
}

function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const getVersion = () => state.version;

// Re-renders on every emit; selectors read the mutable state directly.
export function useStore(selector) {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return selector(state);
}

export function save() {
  writeSave(state);
}

// ---------- toasts ----------
let toastId = 0;
const CAN_BUZZ = typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
const BUZZ = { puff: 10, plop: 8, squeak: 12, pop: 6, treasure: [15, 40, 15], chime: 10, splash: 20, bonk: 18, chomp: [20, 40, 20] };

export function sfx(name) {
  if (!state.settings.sound) return;
  playSound(name);
  // Buzz only on touch screens, and only once the child has tapped (browsers block it before).
  if (BUZZ[name] && CAN_BUZZ && navigator.userActivation?.hasBeenActive) {
    try {
      navigator.vibrate(BUZZ[name]);
    } catch {
      // vibration is a bonus
    }
  }
}

// One quiet line of messages: a single caption at a time, the rest wait their turn (at most three).
const toastQueue = [];
let toastShowing = false;

function showNextToast() {
  const next = toastQueue.shift();
  if (!next) {
    toastShowing = false;
    return;
  }
  toastShowing = true;
  const id = ++toastId;
  state.toasts = [{ id, ...next }];
  emit();
  setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id);
    emit();
    setTimeout(showNextToast, 350); // a breath between captions
  }, next.ms);
}

export function toast(text, emoji = '🐠', ms = 3200, className = '') {
  if (state.toasts.some((t) => t.text === text) || toastQueue.some((t) => t.text === text)) return;
  if (toastQueue.length >= 3) toastQueue.shift(); // old news gives way
  toastQueue.push({ text, emoji, ms, className });
  if (!toastShowing) showNextToast();
}

// A soft, short reply to a button that can't do anything right now. Never queues: if something
// is already being said, it simply stays quiet.
export function murmur(text, emoji = '🐠') {
  if (toastShowing) return;
  toast(text, emoji, 2200, 'is-murmur');
}

// ---------- actions ----------
export function findFish(id) {
  return state.fish.find((f) => f.id === id);
}

export function selectFish(id) {
  state.selectedId = id;
  if (!id) state.followId = null; // a tap on open water ends following too
  state.creatureId = null;
  if (id) {
    state.panel = null;
    const fish = findFish(id);
    if (fish) collectSticker(fish.species);
  }
  emit();
}

/** Close the card and let the camera swim alongside this fish until you tap. */
export function followFish(id) {
  state.followId = id;
  state.selectedId = null;
  state.creatureId = null;
  state.panel = null;
  emit();
}
export function stopFollow() {
  state.followId = null;
  emit();
}

export function openPanel(panel) {
  state.panel = state.panel === panel ? null : panel;
  if (state.panel) {
    state.selectedId = null;
    state.creatureId = null;
  }
  emit();
}

// ---------- tank neighbours and the sticker book ----------
// Tapping a neighbour opens its little learning card and earns its sticker.
export function showCreature(id) {
  // With info cards off, a tap is just for fun (and still earns the sticker).
  state.creatureId = state.settings.infoCards ? id : null;
  state.selectedId = null;
  state.panel = null;
  collectSticker(id);
  emit();
}

export function closeCreature() {
  state.creatureId = null;
  emit();
}

let stickerFlashId = 0;
export function collectSticker(id) {
  const stickers = state.stats.stickers;
  if (!CREATURES[id] || stickers[id]) return;
  stickers[id] = Date.now();
  state.stickerFlash = ++stickerFlashId;
  const got = CREATURE_IDS.filter((c) => stickers[c]).length;
  const lang = state.settings.factLang;
  const { label } = creatureInfo(id, lang);
  if (got === CREATURE_IDS.length) {
    toast('You collected every sticker! You are an ocean expert! 🏆', '📖', 5000);
    sfx('treasure');
    for (const rt of world.runtime.values()) queueEffect('hearts', rt.pos, 2);
  } else if (got === Math.ceil(CREATURE_IDS.length / 2)) {
    toast(`Half the sticker book is full! ${got} of ${CREATURE_IDS.length} 🌟`, '📖', 4500);
    sfx('treasure');
  } else {
    toast(lang === 'bn' ? `নতুন স্টিকার: ${label}!` : `New sticker: ${label}!`, CREATURES[id].emoji, 2600, lang === 'bn' ? 'bn' : '');
    sfx('chime');
  }
  earnPearls(CREATURES[id].kind === 'rare' ? 5 : 2, { quiet: true, capped: CREATURES[id].kind !== 'rare' });
  save();
}

// ---------- pearls and decorations ----------
// Pearls are earned by playing and spent on tank decorations. Small, repeatable rewards share a soft
// daily cap so pearls stay special; rare finds (hidden friends, rare visitors, clam pearls) don't.
const PEARL_DAY_CAP = 15;
let pearlFlashId = 0;

/** Adds pearls. `reason` shows a toast; `quiet` only animates the pearl counter. Returns pearls given. */
export function earnPearls(n, { reason = '', capped = true, quiet = false } = {}) {
  const s = state.stats;
  const today = new Date().toDateString();
  if (s.pearlDay !== today) {
    s.pearlDay = today;
    s.pearlsToday = 0;
  }
  const got = capped ? Math.min(n, Math.max(0, PEARL_DAY_CAP - s.pearlsToday)) : n;
  if (got <= 0) return 0;
  s.pearls = (s.pearls || 0) + got;
  if (capped) s.pearlsToday += got;
  state.pearlFlash = { id: ++pearlFlashId, n: got };
  if (!quiet) {
    sfx('pearl');
    toast(reason || `+${got} pearl${got === 1 ? '' : 's'}!`, '🦪', 3500);
  }
  emit();
  save();
  return got;
}

// The giant clam grows a pearl now and then (counted in play time, the first one quite soon).
let clamPearlIn = 200;
function tickClamPearl(dt) {
  if (world.clamPearl) return;
  clamPearlIn -= dt;
  if (clamPearlIn <= 0) world.clamPearl = true;
}

export function collectClamPearl(pos) {
  if (!world.clamPearl) return;
  world.clamPearl = false;
  clamPearlIn = 2400 + Math.random() * 1200;
  if (pos) queueEffect('hearts', pos, 4);
  const bn = state.settings.factLang === 'bn';
  earnPearls(3, { capped: false, reason: bn ? 'দৈত্যাকার ঝিনুকে একটা মুক্তা পেয়েছ! +৩ 🦪' : 'You found a pearl in the giant clam! +3' });
}

export function buyDecor(id) {
  const item = DECOR[id];
  const s = state.stats;
  if (!item || s.decor?.[id]) return false;
  const have = s.pearls || 0;
  const lang = state.settings.factLang;
  const { label } = decorText(id, lang);
  if (have < item.price) {
    sfx('bonk');
    toast(lang === 'bn' ? `আরও ${bnNumber(item.price - have)}টা মুক্তা লাগবে!` : `You need ${item.price - have} more pearls for that!`, '🦪', 3000, lang === 'bn' ? 'bn' : '');
    return false;
  }
  s.pearls = have - item.price;
  s.decor = { ...s.decor, [id]: { shown: true, at: Date.now() } };
  world.decorPop = { id, t: world.time };
  sfx('treasure');
  toast(lang === 'bn' ? `${label} এখন তোমার ট্যাংকে! 🎉` : `${label} is now in your tank! 🎉`, item.emoji, 3500, lang === 'bn' ? 'bn' : '');
  for (const rt of world.runtime.values()) queueEffect('hearts', rt.pos, 1);
  emit();
  save();
  return true;
}

export function toggleDecor(id) {
  const d = state.stats.decor?.[id];
  if (!d) return;
  state.stats.decor = { ...state.stats.decor, [id]: { ...d, shown: !d.shown } };
  if (!d.shown) world.decorPop = { id, t: world.time };
  sfx(d.shown ? 'plop' : 'pop');
  emit();
  save();
}

// A little fact toast for something special the child just watched happen, shown only the first time.
export function noticeOnce(key, en, bn, emoji = '✨') {
  const seen = (state.stats.seen = state.stats.seen || {});
  if (seen[key]) return;
  seen[key] = Date.now();
  const isBn = state.settings.factLang === 'bn';
  toast(isBn ? bn : en, emoji, 6000, isBn ? 'bn' : '');
  sfx('chime');
  save();
}

// ---------- animal partnerships: a fact toast the first time each one is seen ----------
const PARTNER_FACTS = {
  cleaning: [
    'A fish spa! The cleaner shrimp is eating the bits off the fish, and both of them are happy. 🦐',
    'মাছের স্পা! পরিষ্কারক চিংড়ি মাছের গা থেকে ময়লা খাচ্ছে, আর দুজনেই খুশি। 🦐',
    '🦐',
  ],
  anemone: [
    "The clownfish is snuggling into the anemone. Its stings don't hurt clownfish, so it is a safe home! 🐠",
    'ক্লাউনফিশ অ্যানিমোনের ভেতরে ঢুকে আরাম করছে। অ্যানিমোনের হুল ক্লাউনফিশকে ব্যথা দেয় না, তাই এটা নিরাপদ বাড়ি! 🐠',
    '🐠',
  ],
  moray: [
    "Look! A tiny shrimp is cleaning the moray's teeth, and the moray keeps very still. 🦷",
    'দেখো! ছোট্ট চিংড়ি মোরে ইলের দাঁত পরিষ্কার করছে, আর মোরে একদম চুপ করে আছে। 🦷',
    '🦐',
  ],
  octopusCrab: [
    'The octopus is reaching for the crab! Crabs are an octopus\'s favourite snack, so the crab runs. (Just playing!) 🦀',
    'অক্টোপাস কাঁকড়ার দিকে হাত বাড়াচ্ছে! কাঁকড়া অক্টোপাসের প্রিয় খাবার, তাই কাঁকড়া পালাচ্ছে। (শুধু খেলা!) 🦀',
    '🐙',
  ],
};

function tickPartners() {
  const events = world.partnerEvents;
  while (events.length) {
    const key = events.shift();
    const fact = PARTNER_FACTS[key];
    if (fact) noticeOnce(`partner-${key}`, fact[0], fact[1], fact[2]);
  }
}

// ---------- hide-and-seek: friends hiding in the reef, in a new spot every day ----------
const todayKey = () => new Date().toDateString();

/** Which hidden friends have been found today: { seadragon: bool, pygmySeahorse: bool }. */
export function hiddenFound() {
  const h = state.stats.hidden;
  return h && h.day === todayKey() ? h : {};
}

export function findHidden(id, pos) {
  if (hiddenFound()[id]) {
    showCreature(id);
    return;
  }
  state.stats.hidden = { ...hiddenFound(), day: todayKey(), [id]: true };
  if (pos) queueEffect('hearts', pos, 5);
  for (const rt of world.runtime.values()) queueEffect('hearts', rt.pos, 1);
  const lang = state.settings.factLang;
  const { label } = creatureInfo(id, lang);
  showCreature(id);
  earnPearls(3, {
    capped: false,
    reason: lang === 'bn' ? `দারুণ! তুমি লুকিয়ে থাকা ${label} খুঁজে পেয়েছ! +৩ 🦪` : `Great spotting! You found the hidden ${label.toLowerCase()}! +3`,
  });
}

// Once a day, a gentle nudge that someone is hiding (only after the welcome is done).
let hideHintIn = 45;
function tickHideAndSeek(dt) {
  if (!state.hintDismissed || state.stats.hideHintDay === todayKey()) return;
  hideHintIn -= dt;
  if (hideHintIn > 0) return;
  const found = hiddenFound();
  if (found.seadragon && found.pygmySeahorse) return;
  state.stats.hideHintDay = todayKey();
  const bn = state.settings.factLang === 'bn';
  toast(bn ? '🔍 আজ প্রবালের মধ্যে কেউ লুকিয়ে আছে! খুঁজে পাবে?' : '🔍 Someone is hiding in the reef today! Can you find them?', '🔍', 6000, bn ? 'bn' : '');
  save();
}

export function dismissHint() {
  state.hintDismissed = true;
  emit();
  save();
}

export function setSetting(key, value) {
  state.settings = { ...state.settings, [key]: value };
  if (key === 'sharkVisits' && !value) sendSharkAway(true);
  if (key === 'tankTime') tickDaylight();
  if (key === 'hungryFish') world.hungerOn = !!value;
  if (key === 'observeMode') {
    world.observe = !!value;
    world.asma.missing = false;
    if (value) {
      sendSharkAway(true);
      state.selectedId = null;
      state.creatureId = null;
      state.panel = null;
    }
  }
  if (key === 'infoCards' && !value) {
    state.selectedId = null;
    state.creatureId = null;
  }
  emit();
  save();
}

function foodCheck() {
  if (!state.fish.length) return false;
  if (!state.fish.some((f) => f.fullness < 0.95)) {
    murmur('Their tummies are full 😌', '😌');
    return false;
  }
  if (activePellets().length >= 8) {
    murmur('Let them finish this food first', '🧽');
    return false;
  }
  return true;
}

// Drops one pellet exactly where the child tapped in the water.
export function dropFoodAt(point) {
  if (!foodCheck()) return;
  const b = world.bounds;
  const x = Math.max(b.minX - 0.3, Math.min(b.maxX + 0.3, point.x));
  const y = Math.max(world.floorY + 0.3, Math.min(world.dropY + 0.3, point.y));
  const p = spawnPellet(x, point.z, y);
  if (p) {
    p.ping = world.time; // nearby fish notice food placed for them
    queueEffect('bubbles', p.pos, 4);
    sfx('plop');
  }
}

// Tapping empty water first closes an open card or panel; otherwise it drops food there.
export function tapWater(point) {
  const cardOpen = state.settings.infoCards && (state.selectedId || state.creatureId);
  if (state.panel || cardOpen) {
    state.selectedId = null;
    state.panel = null;
    state.creatureId = null;
    emit();
    return;
  }
  // At night the water lights up with glowing plankton wherever it is touched.
  if (state.daylight === 'night') queueEffect('sparkles', point, 16);
  if (state.subDriving) {
    // Driving the submarine: a tap in the water marks where the next missile flies.
    world.gear.aimAt = point.clone();
    queueEffect('bubbles', point, 3);
    return;
  }
  if (state.settings.observeMode) {
    // Just watching: a tap is a little splash that makes nearby fish flinch, not food.
    world.startle.pos.copy(point);
    world.startle.time = world.time;
    queueEffect('bubbles', point, 5);
    return;
  }
  dropFoodAt(point);
}

export function feed() {
  if (!foodCheck()) return;
  const hungryFish = state.fish.filter((f) => f.fullness < 0.95);
  const count = Math.min(5, hungryFish.length + 2);
  const { minX, maxX } = world.bounds;
  const center = minX + Math.random() * (maxX - minX);
  // Food drifts down one flake after another, like a little snowfall from the surface.
  for (let i = 0; i < count; i++) {
    const x = Math.max(minX, Math.min(maxX, center + (Math.random() - 0.5) * 3));
    const z = -1.5 + Math.random() * 3;
    setTimeout(() => {
      spawnPellet(x, z);
      const slot = world.surfaceTaps[world.surfaceTapNext++ % world.surfaceTaps.length];
      slot.set(x, z - 1.5, world.time, 0.45); // each flake dimples the surface
    }, i * 170 + Math.random() * 90);
  }
  sfx('plop');
}

export function eatPellet(fish, pellet) {
  fish.hunger = Math.max(0, fish.hunger - 0.38);
  fish.fullness = Math.min(1, fish.fullness + PELLET_FULLNESS);
  fish.affection = Math.min(1, fish.affection + AFFECTION_PER_PELLET);
  fish.health = Math.min(1, fish.health + HEALTH_PER_PELLET);
  fish.snacks++;
  fish.warned = false;
  const before = fish.growth;
  fish.growth = Math.min(1, fish.growth + GROWTH_PER_PELLET);
  state.stats.pellets++;
  queueEffect('hearts', pellet.pos, 4);
  queueEffect('bubbles', pellet.pos, 6);
  sfx('pop');

  COLOR_UNLOCKS.forEach((m, i) => {
    if (before < m && fish.growth >= m && fish.unlocked < i + 2) {
      fish.unlocked = i + 2;
      toast(`${fish.name} grew bigger and unlocked a new color!`, '✨');
      sfx('chime');
    }
  });
  if (before < 1 && fish.growth >= 1) toast(`${fish.name} is all grown up!`, '🌟');
  if (fish.fullness >= 0.99) {
    const rt = world.runtime.get(fish.id);
    if (rt) rt.emoteOverride = { type: 'full', time: 2.5 };
    if (fish.id === state.selectedId) murmur(`${fish.name} is full. Yum!`, '😋');
  }

  maybeHaveBaby(fish);
  emit();
  save();
}

function maybeHaveBaby(parent) {
  if (parent.growth < 1 || parent.affection < 0.8 || parent.babies >= 1) return;
  if (state.fish.length >= MAX_FISH) return;
  const baby = createFish([...state.fish, ...state.memorial], parent.species, {
    growth: 0,
    affection: 0.3,
    hunger: 0.6,
    personality: pick(PERSONALITY_IDS),
    colorIdx: Math.floor(Math.random() * parent.unlocked),
    unlocked: parent.unlocked,
  });
  parent.babies++;
  state.stats.births++;
  const rt = world.runtime.get(parent.id);
  if (rt) baby.spawnAt = rt.pos.clone();
  state.fish = [...state.fish, baby];
  toast(`A baby ${SPECIES[parent.species].label} named ${baby.name} was born!`, '🎉', 4500);
  sfx('chime');
}

export function petFish(fish) {
  const now = performance.now();
  const rtNow = world.runtime.get(fish.id);
  if (rtNow) {
    // Each personality answers a tap in its own way.
    const r = Math.random();
    if (SPECIES[fish.species].spikes) rtNow.puffUp = 1.6; // the pufferfish puffs in surprise
    else if (fish.personality === 'shy' && r < 0.6) {
      // A bashful dart away, then a peek back with a blush.
      rtNow.startle = 0.5;
      rtNow.flinchSide = Math.random() < 0.5 ? -1 : 1;
      rtNow.startleDir.set(rtNow.flinchSide * 0.8, 0.25, -0.6).normalize();
      rtNow.retarget = 1.4;
      rtNow.emoteOverride = { type: 'love', time: 2.2 };
    } else if (fish.personality === 'sleepy' && r < 0.6) {
      rtNow.squint = 1; // wakes with a slow blink and a lazy wiggle
      rtNow.happyTimer = Math.max(rtNow.happyTimer, 1.2);
      rtNow.sleeping = 0;
    } else if ((fish.personality === 'greedy' && r < 0.6) || r < 0.3) {
      rtNow.loop = LOOP_TIME; // a cheeky somersault
      if (fish.personality === 'greedy' && world.hungerOn && fish.fullness < 0.95) rtNow.emoteOverride = { type: 'hungry', time: 2 };
    } else rtNow.flip = FLIP_TIME; // a happy barrel roll
    rtNow.look.set(rtNow.pos.x * 0.5, rtNow.pos.y, 12); // glance out at whoever tapped
    rtNow.lookTime = 1.5;
  }
  sfx(SPECIES[fish.species].spikes ? 'puff' : 'squeak');
  if (!fish.lastPet || now - fish.lastPet > 8000) {
    fish.lastPet = now;
    fish.affection = Math.min(1, fish.affection + 0.02);
    const rt = world.runtime.get(fish.id);
    if (rt) {
      rt.happyTimer = 1.6;
      queueEffect('hearts', rt.pos, 3);
    }
  }
  selectFish(fish.id);
}

// Treasure chest: a surprise fact plus sparkles, with a short cooldown while the lid is open.
export const CHEST_OPEN_TIME = 5;
let chestOpenedAt = -Infinity;
let chestPearlAt = -Infinity;

export function openChest(pos) {
  const now = performance.now() / 1000;
  if (now - chestOpenedAt < CHEST_OPEN_TIME) return false;
  chestOpenedAt = now;
  const lang = state.settings.factLang;
  const fact = pick(allFacts(lang));
  queueEffect('bubbles', pos, 16);
  queueEffect('hearts', pos, 3);
  sfx('treasure');
  state.stats.treasures = (state.stats.treasures || 0) + 1;
  toast(fact.text, '🪙', 7000, lang === 'bn' ? 'bn' : '');
  if (now - chestPearlAt > 120 && earnPearls(1, { quiet: true })) chestPearlAt = now;
  save();
  return true;
}

export function cycleColor(fish) {
  fish.colorIdx = (fish.colorIdx + 1) % fish.unlocked;
  emit();
  save();
}

// Tells the child, once, about fish lost while the app was closed.
export function announceLosses() {
  for (const fish of state.newcomers) {
    const kind = SPECIES[fish.species].label.toLowerCase();
    toast(`A ${kind} named ${fish.name} moved into your tank! Say hello!`, NEWCOMERS[fish.species], 5000);
  }
  state.newcomers = [];
  const lost = state.lostWhileAway;
  if (!lost.length) return;
  state.lostWhileAway = [];
  const names = lost.join(', ');
  toast(`${names} got too hungry while you were away. Visit 🌈 Memories to remember them.`, '💔', 7000);
}

export function adoptFish() {
  if (state.fish.length) return;
  state.fish = starterFish(state.memorial);
  state.panel = null;
  emit();
  save();
  toast('New fish friends moved in!', '🐠', 4000);
}

function killFish(fish) {
  const rt = world.runtime.get(fish.id);
  if (rt) queueEffect('bubbles', rt.pos, 14);
  state.memorial = [...state.memorial, memoryOf(fish)];
  state.fish = state.fish.filter((f) => f !== fish);
  if (state.selectedId === fish.id) state.selectedId = null;
  toast(`${fish.name} got too hungry and passed away. We will always remember ${fish.name} in Memories.`, '💔', 6000);
  sfx('sad');
  save();
}

// Memories survive a reset on purpose: a new tank does not forget lost friends.
export function resetAquarium() {
  clearSave();
  clearPellets();
  world.runtime.clear();
  state.fish = starterFish(state.memorial);
  state.selectedId = null;
  state.panel = null;
  state.stats = { ...freshStats(), stickers: state.stats.stickers, pearls: state.stats.pearls, decor: state.stats.decor, clownNest: state.stats.clownNest, visitDays: state.stats.visitDays, lastVisitDay: state.stats.lastVisitDay };
  emit();
  save();
  toast('A fresh new aquarium!', '🌊');
}

// ---------- Asma, the kind girl who dives in to visit ----------
const ASMA_REST = 20; // seconds she needs to catch her breath before diving again
const ASMA_MISSED = 90; // how long the fish keep asking for her after she leaves
const HELLO_LINES = ['Here I come! 🏊‍♀️', 'Hello, little fishies! 💕', 'Splash! Can I play with you? 🌊'];
const ARRIVE_LINES = ['Hi friends! I missed you! 💖', 'Look at you, so colorful! 🌈', 'Come here, my little fishies! 🥰'];
const SNACK_LINES = ['Here is a yummy snack! 🍤', 'Snack time, sweeties! 😋', 'One for you, and one for you! 🍤'];
const ADORE_LINES = ['You are so cute! 🥰', 'I love your shiny fins! ✨', 'You swim so beautifully! 💖', 'Best fish friends forever! 🐠'];
const TAP_LINES = ['Hehe, that tickles! 😊', 'Wheee! 💫', 'Hi there! 👋'];
const nowSec = () => performance.now() / 1000;
let nextAsmaIn = 45; // her first surprise visit comes soon; later ones every few minutes

function asmaSays(lines) {
  state.asma = { ...state.asma, line: pick(lines) };
}

export function inviteAsma() {
  if (!state.fish.length) {
    murmur('Adopt a fish first, then Asma can visit', '👧');
    return;
  }
  if (state.asma.phase !== 'idle') {
    return;
    return;
  }
  const wait = Math.ceil(state.asma.restUntil - nowSec());
  if (wait > 0) {
    murmur(`Asma is resting, back in ${wait}s`, '👧');
    return;
  }
  startVisit();
  state.asma = { ...state.asma, visible: true, phase: 'diving', missUntil: 0 };
  asmaSays(HELLO_LINES);
  if (world.shark.phase !== 'idle' && world.shark.phase !== 'leaving') {
    sendSharkAway(true);
    state.shark = { ...state.shark, hitsLeft: 0 };
    asmaSays(['Shoo, shark! Leave my fishies alone! 💪']);
    toast('Asma chased the shark away! 💪', '👧', 4000);
  }
  state.stats.asmaVisits = (state.stats.asmaVisits || 0) + 1;
  nextAsmaIn = 180 + Math.random() * 120;
  sfx('splash');
  emit();
}

function asmaGiveSnack() {
  const someoneHungry = state.fish.some((f) => f.fullness < 0.95);
  if (someoneHungry && activePellets().length < 6) {
    const p = spawnPellet(0, 0, 0);
    if (p) {
      snackSpot(p.pos);
      p.ping = world.time;
      sfx('plop');
    }
    asmaSays(SNACK_LINES);
  } else {
    asmaSays(ADORE_LINES);
  }
  // Her love rubs off on the fish.
  for (const f of state.fish) f.affection = Math.min(1, f.affection + 0.01);
  queueEffect('hearts', world.asma.pos.clone().setY(world.asma.pos.y + 1.4), 2);
}

// Events from Asma's swim (see sim/asmaBrain.js).
export function asmaEvent(event) {
  if (event === 'arrived') {
    state.asma = { ...state.asma, phase: 'playing' };
    asmaSays(nowSec() < loveUntil ? loveLines : ARRIVE_LINES);
    sfx('giggle');
  } else if (event === 'snack') {
    asmaGiveSnack();
  } else if (event === 'surfacing') {
    state.asma = { ...state.asma, phase: 'surfacing', line: "I need air! I'll come back soon! 💨" };
    sfx('gasp');
  } else if (event === 'left') {
    const now = nowSec();
    state.asma = { visible: false, phase: 'idle', line: '', restUntil: now + ASMA_REST, missUntil: now + ASMA_MISSED };
    world.asma.missing = true;
    save();
  }
  emit();
}

export function petAsma() {
  world.asma.twirl = 0.9;
  queueEffect('hearts', world.asma.pos.clone().setY(world.asma.pos.y + 1.6), 4);
  asmaSays(TAP_LINES);
  sfx('giggle');
  emit();
}

let loveLines = [];
let loveUntil = 0;

// Anniversary surprise: hearts from every fish, the shark is sent off, and Asma dives in to celebrate.
// `line` is what Asma says right away; `lines` are what she picks from when she arrives.
export function celebrateAnniversary(line, lines) {
  for (const f of state.fish) {
    f.affection = Math.min(1, f.affection + 0.02);
    const rt = world.runtime.get(f.id);
    if (rt) {
      rt.scared = 0;
      rt.happyTimer = 4;
      rt.flip = FLIP_TIME;
      queueEffect('hearts', rt.pos, 5);
    }
  }
  sendSharkAway(true);
  if (state.shark.visible) state.shark = { ...state.shark, hitsLeft: 0 };
  const a = state.asma;
  if (state.fish.length && a.phase === 'idle') {
    startVisit();
    state.asma = { ...a, visible: true, phase: 'diving', missUntil: 0 };
    state.stats.asmaVisits = (state.stats.asmaVisits || 0) + 1;
    sfx('splash');
  }
  loveUntil = nowSec() + 40;
  loveLines = lines;
  state.asma = { ...state.asma, line };
  world.asma.twirl = 0.9;
  sfx('treasure');
  emit();
}

function tickAsma(dt) {
  const a = state.asma;
  if (a.missUntil && nowSec() > a.missUntil) {
    state.asma = { ...a, missUntil: 0 };
    world.asma.missing = false;
  }
  if (state.settings.asmaVisits && !state.settings.observeMode && state.hintDismissed && state.fish.length && a.phase === 'idle') {
    nextAsmaIn -= dt;
    if (nextAsmaIn <= 0 && nowSec() > a.restUntil) inviteAsma();
  }
}

// ---------- the shark: a bit of excitement, never actually dangerous ----------
let nextSharkIn = 75; // first visit a little while after play starts, later ones every few minutes
let lastFaintToast = -Infinity;

export function summonShark() {
  if (!state.fish.length) {
    return;
    return;
  }
  if (world.shark.phase !== 'idle') {
    return;
    return;
  }
  if (state.asma.phase !== 'idle') {
    murmur('The shark is shy of Asma', '🦈');
    return;
  }
  if (subActive()) {
    murmur('The shark is shy of the submarine', '🦈');
    return;
  }
  startShark();
  state.shark = { visible: true, hitsLeft: SHARK_HITS };
  state.panel = null;
  nextSharkIn = 150 + Math.random() * 90;
  toast(`Uh oh, a shark! Tap it ${SHARK_HITS} times to chase it away!`, '🦈', 5000);
  sfx('shark');
  emit();
}

// Every tap bonks the shark on the nose; enough taps send it fleeing.
export function shooShark() {
  const s = world.shark;
  if (s.phase === 'idle' || s.phase === 'leaving') return;
  collectSticker('shark');
  s.hits++;
  s.hurt = 0.7;
  queueEffect('bubbles', s.pos, 8);
  sfx('bonk');
  if (s.hits >= SHARK_HITS) {
    sendSharkAway(true);
    state.stats.sharksShooed = (state.stats.sharksShooed || 0) + 1;
    for (const f of state.fish) {
      f.affection = Math.min(1, f.affection + 0.02);
      const rt = world.runtime.get(f.id);
      if (rt) {
        rt.scared = 0;
        rt.happyTimer = 2;
        queueEffect('hearts', rt.pos, 2);
      }
    }
    toast('Hooray! You chased the shark away. The fish love you! 🦸', '🎉', 4500);
    sfx('chime');
    save();
  }
  state.shark = { ...state.shark, hitsLeft: Math.max(0, SHARK_HITS - s.hits) };
  emit();
}

// Events from the shark's swim (see sim/sharkBrain.js).
export function sharkEvent(event) {
  if (event.type === 'caught') {
    const fish = findFish(event.id);
    const rt = world.runtime.get(event.id);
    if (!fish || !rt) return;
    rt.fainted = 3.5;
    rt.scared = 0;
    // A fright costs a little health, but the shark can never finish a fish off.
    if (fish.health > 0.2) fish.health = Math.max(0.2, fish.health - 0.06);
    queueEffect('bubbles', rt.pos, 10);
    sfx('chomp');
    const now = nowSec();
    if (now - lastFaintToast > 8) {
      lastFaintToast = now;
      toast(`${fish.name} fainted from fright! Tap the shark to chase it away!`, '😵', 3500);
    }
  } else if (event.type === 'bored') {
    state.shark = { ...state.shark, hitsLeft: 0 };
    toast('The shark got bored and swam away. Phew!', '🦈', 3500);
  } else if (event.type === 'left') {
    state.shark = { visible: false, hitsLeft: 0 };
  } else return;
  emit();
}

function tickShark(dt) {
  if (!state.settings.sharkVisits || state.settings.observeMode || !state.hintDismissed || !state.fish.length) return;
  if (world.shark.phase !== 'idle' || state.asma.phase !== 'idle' || visitorActive() || subActive()) return;
  if (state.daylight === 'night') return; // nights stay calm
  nextSharkIn -= dt;
  if (nextSharkIn <= 0) summonShark();
}

// ---------- big visitors passing behind the reef ----------
let nextVisitorIn = 60;

const RARE_CHANCE = 0.08;
const RARE_PROMISE = 2 * 24 * 3600 * 1000; // a rare guest at least every two days of play

// Usually a regular visitor; sometimes (and surely after two days without one) a rare guest,
// preferring the ones the child has not met yet.
function pickVisitorKind() {
  const s = state.stats;
  if (!s.lastRare) s.lastRare = Date.now();
  const due = Date.now() - s.lastRare > RARE_PROMISE;
  if (!due && Math.random() > RARE_CHANCE) {
    // Whale migration season: the big whale passes by more often.
    return hasEvent('whales', oceanDate()) && Math.random() < 0.4 ? 'whale' : undefined;
  }
  const unseen = RARE_KINDS.filter((k) => !s.stickers[k]);
  return pick(unseen.length ? unseen : RARE_KINDS);
}

function announceRare(kind) {
  state.stats.lastRare = Date.now();
  const lang = state.settings.factLang;
  const { label } = creatureInfo(kind, lang);
  toast(
    lang === 'bn' ? `✨ বিরল অতিথি! ${label} সাঁতরে যাচ্ছে। তাড়াতাড়ি ছুঁয়ে দেখো!` : `✨ Rare sighting! A ${label.toLowerCase()} is swimming by. Tap it quickly!`,
    CREATURES[kind].emoji,
    6000,
    lang === 'bn' ? 'bn' : '',
  );
  sfx(kind === 'humpback' ? 'song' : 'chime');
  save();
}

export function callVisitor(kind) {
  if (visitorActive() || world.shark.phase !== 'idle') return false;
  const started = startVisitor(kind || pickVisitorKind());
  if (started === 'whale') sfx('whale');
  if (RARE_KINDS.includes(started)) announceRare(started);
  nextVisitorIn = 180 + Math.random() * 120;
  return true;
}

// ---------- the visiting submarine ----------
// Now and then a little submarine cruises through. Tap it to drive it with the joystick.
let nextSubIn = 240 + Math.random() * 240;

export function callSubmarine() {
  if (subActive() || world.shark.phase !== 'idle') return false;
  startSub(world.bounds.maxX + 1.5);
  state.subLight = true;
  nextSubIn = 420 + Math.random() * 300;
  const bn = state.settings.factLang === 'bn';
  toast(bn ? 'একটা ছোট্ট সাবমেরিন আসছে! ট্যাপ করে চালাও 🚢' : 'A little submarine is coming! Tap it to drive it 🚢', '🚢', 4500, bn ? 'bn' : '');
  sfx('horn');
  emit();
  return true;
}

export function tapSubmarine() {
  const s = world.sub;
  if (s.phase === 'driving') {
    subHorn();
    return;
  }
  if (!driveSub()) return;
  state.subDriving = true;
  state.selectedId = null;
  state.creatureId = null;
  state.panel = null;
  collectSticker('submarine');
  const bn = state.settings.factLang === 'bn';
  toast(bn ? 'তুমি এখন ক্যাপ্টেন! জয়স্টিক দিয়ে চালাও 🕹️' : "You're the captain! Drive with the joystick 🕹️", '🚢', 4000, bn ? 'bn' : '');
  sfx('horn');
  emit();
}

// ---------- made for Asma: the weekly bottle and the monthly love pearl ----------
export function openKeepsake(kind) {
  state.keepsake = kind;
  state.selectedId = null;
  state.creatureId = null;
  emit();
}

export function closeKeepsake() {
  state.keepsake = null;
  state.keepsakeVersion = (state.keepsakeVersion || 0) + 1; // the read bottle floats away
  emit();
}

// ---------- made for Asma: the hidden heart's note and the love coral's card ----------
export function openHeartNote() {
  state.heartOpen = true;
  state.selectedId = null;
  state.creatureId = null;
  emit();
}

export function closeHeartNote() {
  state.heartOpen = false;
  state.heartVersion = (state.heartVersion || 0) + 1; // the found heart disappears
  emit();
}

export function openLoveCoral() {
  state.loveCoralOpen = true;
  state.selectedId = null;
  state.creatureId = null;
  emit();
}

export function closeLoveCoral() {
  state.loveCoralOpen = false;
  emit();
}

export function sendSubmarineHome() {
  sendSubHome();
  state.subDriving = false;
  emit();
}

export function toggleSubLight() {
  world.sub.light = !world.sub.light;
  state.subLight = world.sub.light;
  sfx('light');
  emit();
}

export function subHorn() {
  sfx('horn');
  queueEffect('bubbles', world.sub.pos, 6);
  // Fish close by are startled by the toot.
  world.startle.pos.copy(world.sub.pos);
  world.startle.time = world.time;
}

// The rail's 🚢 button: call the submarine (straight into the captain's seat), or send it home.
export function toggleSubmarine() {
  const s = world.sub;
  if (s.phase === 'driving') return sendSubmarineHome();
  if (s.phase === 'cruising') return tapSubmarine();
  if (s.phase === 'leaving' || world.shark.phase !== 'idle') {
    murmur('The submarine will be back soon', '🚢');
    return undefined;
  }
  summonSub(world.bounds.maxX + 1.5);
  s.light = true;
  state.subLight = true;
  state.subDriving = true;
  state.selectedId = null;
  state.creatureId = null;
  state.panel = null;
  collectSticker('submarine');
  const bn = state.settings.factLang === 'bn';
  toast(
    bn ? 'সাবমেরিন হাজির, ক্যাপ্টেন! 💥 টর্পেডো, 🚀 মিসাইল, 🦾 হাতল দিয়ে সাগর পরিষ্কার করো' : 'Your submarine is here, captain! Clean the ocean with 💥 torpedoes, 🚀 missiles and the 🦾 grabber',
    '🚢',
    5000,
    bn ? 'bn' : '',
  );
  sfx('horn');
  emit();
  return undefined;
}

// The camera on the submarine: a flash, then a postcard of what is in front of it.
export function subPhoto() {
  sfx('shutter');
  state.postcardFocus = true;
  state.panel = 'postcard';
  state.photoFlash = (state.photoFlash || 0) + 1;
  emit();
}

// ---------- rewards from the submarine's gear (sim/subGear.js) ----------
const TRASH_FACTS = {
  bottle: [
    'A plastic bottle can stay in the sea for 450 years! Thank you for cleaning it up.',
    'একটা প্লাস্টিকের বোতল সাগরে ৪৫০ বছর থেকে যেতে পারে! পরিষ্কার করার জন্য ধন্যবাদ।',
  ],
  bag: [
    'Turtles think floating plastic bags are jellyfish and try to eat them. You just saved a turtle!',
    'কচ্ছপেরা ভাসমান প্লাস্টিকের ব্যাগকে জেলিফিশ ভেবে খেতে চায়। তুমি একটা কচ্ছপকে বাঁচালে!',
  ],
  can: ['Metal cans rust slowly and can cut animals. Recycling one can saves energy too!', 'ধাতব ক্যান আস্তে আস্তে মরিচা ধরে আর প্রাণীদের কেটে দিতে পারে। একটা ক্যান রিসাইকেল করলে শক্তিও বাঁচে!'],
  net: [
    'Lost fishing nets are called ghost nets. They keep catching animals by mistake, so removing them is very important!',
    'হারানো মাছ ধরার জালকে বলে "ভূতুড়ে জাল"। এগুলো ভুল করে প্রাণী ধরতেই থাকে, তাই সরানো খুব জরুরি!',
  ],
};
const TREASURE_TEXT = {
  conch: ['You found a conch shell! 🐚', 'তুমি একটা শঙ্খ পেয়েছ! 🐚'],
  pearl: ['A real pearl! ✨', 'একটা আসল মুক্তা! ✨'],
  coin: ['A gold coin from an old ship! 🪙', 'পুরনো জাহাজের একটা সোনার মুদ্রা! 🪙'],
};
const BOTTLE_NOTES = [
  ['A message in a bottle: "Whoever finds this, you are a wonderful ocean helper!" 💌', 'বোতলের চিঠি: "যে এটা পাবে, তুমি সাগরের দারুণ বন্ধু!" 💌'],
  ['A message in a bottle: "The fish say thank you for keeping their home clean!" 💌', 'বোতলের চিঠি: "পরিষ্কার রাখার জন্য মাছেরা তোমাকে ধন্যবাদ দিচ্ছে!" 💌'],
  ['A message in a bottle: "Be kind to every creature, big and small." 💌', 'বোতলের চিঠি: "ছোট-বড় সব প্রাণীর প্রতি দয়ালু হও।" 💌'],
  ['A message in a bottle: "A treasure map? No, just a smile for you! 😊" 💌', 'বোতলের চিঠি: "গুপ্তধনের মানচিত্র? না, তোমার জন্য একটা হাসি! 😊" 💌'],
];
const CLEAN_MILESTONES = { 10: 3, 50: 5, 100: 10 };

function tickGear() {
  const events = world.gear.events;
  if (!events.length) return;
  const s = state.stats;
  const bn = state.settings.factLang === 'bn';
  const say = (pair, emoji, ms = 3500) => toast(pair[bn ? 1 : 0], emoji, ms, bn ? 'bn' : '');
  while (events.length) {
    const e = events.shift();
    if (e.type === 'trash') {
      s.trashCleaned = (s.trashCleaned || 0) + 1;
      const fact = TRASH_FACTS[e.item];
      if (fact) noticeOnce(`trash-${e.item}`, fact[0], fact[1], '♻️');
      if (s.trashCleaned % 5 === 0) earnPearls(1, { quiet: true });
      const bonus = CLEAN_MILESTONES[s.trashCleaned];
      if (bonus) {
        say([`${s.trashCleaned} pieces of rubbish cleaned! The ocean is sparkling 🌊`, `${s.trashCleaned}টা ময়লা পরিষ্কার! সাগর ঝকঝক করছে 🌊`], '♻️', 5000);
        earnPearls(bonus, { capped: false, quiet: true });
      }
    } else if (e.type === 'treasure') {
      s.subTreasure = (s.subTreasure || 0) + 1;
      if (e.item === 'message') say(BOTTLE_NOTES[Math.floor(Math.random() * BOTTLE_NOTES.length)], '💌', 6000);
      else say(TREASURE_TEXT[e.item], '💎');
      if (e.item === 'pearl') earnPearls(2, { capped: false, quiet: true });
      else earnPearls(1, { quiet: true });
      sfx('treasure');
    } else if (e.type === 'bullseye') {
      say(['🎯 Bullseye! Great shot, captain!', '🎯 একদম নিশানায়! দারুণ, ক্যাপ্টেন!'], '🎯', 2500);
    } else if (e.type === 'sharkFright') {
      if (world.shark.phase !== 'idle' && world.shark.phase !== 'leaving') {
        sendSharkAway(true);
        state.shark = { ...state.shark, hitsLeft: 0 };
        say(['The shark got a fright and swam away! 🦈💨', 'হাঙর ভয় পেয়ে পালিয়ে গেছে! 🦈💨'], '🦈');
      }
    }
  }
  state.stats = { ...s };
  save();
}

function tickSubmarine(dt) {
  tickGear();
  if (state.subDriving && world.sub.phase !== 'driving') state.subDriving = false;
  if (!state.settings.visitors || !state.hintDismissed) return;
  if (subActive() || world.shark.phase !== 'idle' || state.asma.phase !== 'idle') return;
  nextSubIn -= dt;
  if (nextSubIn <= 0) callSubmarine();
}

// ---------- weather ----------
function rainToast(change) {
  const bn = state.settings.factLang === 'bn';
  if (change === 'start')
    toast(bn ? 'বৃষ্টি পড়ছে! পানির ওপরে ফোঁটাগুলো দেখো 🌧️' : "It's raining! Look at the drops on the water 🌧️", '🌧️', 4000, bn ? 'bn' : '');
  else if (change === 'stop')
    toast(bn ? 'বৃষ্টি থেমেছে, রোদ উঠেছে! আলোয় রংধনু 🌈' : 'The rain stopped and the sun is back! A rainbow in the light 🌈', '🌈', 4000, bn ? 'bn' : '');
}

function tickRain() {
  const change = tickWeather();
  if (change) rainToast(change);
  if (world.weather.rain > 0.3 && state.settings.sound) sfx('rain');
}

export function makeRain() {
  startRain();
  rainToast('start');
}

// ---------- coral spawning: on full-moon nights the corals release their eggs ----------
const SPAWN_SECONDS = 70;
let spawnWait = 25;
let spawnedTonight = false;

export function startSpawning() {
  world.spawning.until = world.time + SPAWN_SECONDS;
  spawnedTonight = true;
  const bn = state.settings.factLang === 'bn';
  toast(bn ? 'প্রবালেরা ডিম ছাড়ছে! গোলাপি তুষার দেখো ✨' : 'The corals are spawning! Watch the pink snow rise ✨', '✨', 4500, bn ? 'bn' : '');
  noticeOnce(
    'coral-spawning',
    'Real corals all spawn on the same few nights after a full moon, so their eggs can meet in the water and become new baby corals.',
    'আসল প্রবালেরা পূর্ণিমার পরের কয়েক রাতে একসাথে ডিম ছাড়ে, যাতে ডিমগুলো পানিতে মিলে নতুন ছোট্ট প্রবাল হতে পারে।',
    '🪸',
  );
  sfx('chime');
}

function tickSpawning(dt) {
  if (state.daylight !== 'night') {
    spawnedTonight = false;
    spawnWait = 25;
    return;
  }
  if (spawnedTonight || !state.hintDismissed || !isFullMoon()) return;
  spawnWait -= dt;
  if (spawnWait <= 0) startSpawning();
}

// ---------- the clownfish family: eggs by the anemone, then babies that grow ----------
const NEST_FACTS = {
  laid: [
    'The clownfish laid eggs on the rock by the anemone! The dad will guard them and fan them with his fins. 🥚',
    'ক্লাউনফিশ অ্যানিমোনের পাশের পাথরে ডিম পেড়েছে! বাবা মাছ ডিম পাহারা দেবে আর পাখনা দিয়ে বাতাস করবে। 🥚',
  ],
  hatched: [
    'The clownfish eggs hatched! Tiny babies are hiding by the anemone. Come back each day to watch them grow. 🐠',
    'ক্লাউনফিশের ডিম ফুটেছে! ছোট্ট বাচ্চারা অ্যানিমোনের পাশে লুকিয়ে আছে। প্রতিদিন এসে ওদের বড় হওয়া দেখো। 🐠',
  ],
  grown: [
    'The baby clownfish are all grown up and have swum off to find their own anemones. Goodbye, little ones! 👋',
    'ক্লাউনফিশের বাচ্চারা বড় হয়ে নিজেদের অ্যানিমোন খুঁজতে চলে গেছে। বিদায়, ছোট্টরা! 👋',
  ],
};

function nestToast(key) {
  const bn = state.settings.factLang === 'bn';
  toast(NEST_FACTS[key][bn ? 1 : 0], key === 'grown' ? '👋' : '🐠', 6000, bn ? 'bn' : '');
}

function tickNest() {
  const s = state.stats;
  const today = new Date().toDateString();
  let n = s.clownNest;
  if (!n) n = s.clownNest = { stage: null, days: 0, lastDay: today, restUntil: 0 };
  let changed = false;
  if (n.lastDay !== today) {
    n.lastDay = today;
    n.days++; // one more day the tank was visited
    changed = true;
  }
  if (!n.stage) {
    const parent = state.fish.find((f) => f.species === 'clownfish' && f.fullness > 0.5 && f.health > 0.8);
    if (parent && state.hintDismissed && state.daylight === 'day' && n.days >= n.restUntil && Math.random() < 1 / 90) {
      Object.assign(n, { stage: 'eggs', laidDay: n.days });
      nestToast('laid');
      changed = true;
    }
  } else if (n.stage === 'eggs' && n.days - n.laidDay >= 2) {
    Object.assign(n, { stage: 'babies', hatchDay: n.days, babies: 3 + Math.floor(Math.random() * 2) });
    nestToast('hatched');
    sfx('giggle');
    changed = true;
  } else if (n.stage === 'babies' && n.days - n.hatchDay >= 9) {
    Object.assign(n, { stage: null, restUntil: n.days + 3 });
    nestToast('grown');
    changed = true;
  }
  if (changed) {
    s.clownNest = { ...n };
    save();
  }
}

// World Oceans Day (8 June): a sparkle and a note, once that day.
let oceansDayDone = false;
function tickOceansDay() {
  if (oceansDayDone || !state.hintDismissed) return;
  oceansDayDone = true;
  const day = oceanDate();
  if (!hasEvent('oceansDay', day)) return;
  noticeOnce(
    `oceans-day-${day.getFullYear()}`,
    'Happy World Oceans Day! The ocean gives us half the air we breathe. Let us keep it clean! 🌍',
    'শুভ বিশ্ব মহাসাগর দিবস! আমরা যে বাতাসে শ্বাস নিই তার অর্ধেকটা দেয় সাগর। চলো সাগরকে পরিষ্কার রাখি! 🌍',
    '🌍',
  );
  for (const rt of world.runtime.values()) queueEffect('sparkles', rt.pos, 3);
}

// ---------- the growing reef: one more visit day, now and then a milestone ----------
const REEF_MILESTONES = {
  7: ['A week of visits! New baby corals are growing on the reef 🪸', 'এক সপ্তাহ ধরে আসছ! প্রবাল প্রাচীরে নতুন ছোট্ট প্রবাল গজাচ্ছে 🪸'],
  14: ['Two weeks! Your reef is getting bigger and more colourful 🌈', 'দুই সপ্তাহ! তোমার প্রবাল প্রাচীর আরও বড় আর রঙিন হচ্ছে 🌈'],
  30: ['A whole month! Your reef is fully grown and beautiful. Thank you for caring 💖', 'পুরো এক মাস! তোমার প্রবাল প্রাচীর পুরো বড় আর সুন্দর হয়েছে। যত্নের জন্য ধন্যবাদ 💖'],
};

function tickVisitDays() {
  const s = state.stats;
  const today = new Date().toDateString();
  if (s.lastVisitDay === today) return;
  s.lastVisitDay = today;
  s.visitDays = (s.visitDays || 0) + 1;
  const m = REEF_MILESTONES[s.visitDays];
  if (m) {
    const bn = state.settings.factLang === 'bn';
    toast(m[bn ? 1 : 0], '🪸', 6000, bn ? 'bn' : '');
    earnPearls(5, { capped: false, quiet: true });
  }
  state.stats = { ...s };
  save();
}

function tickVisitors(dt) {
  if (!state.settings.visitors || !state.hintDismissed) return;
  if (visitorActive() || world.shark.phase !== 'idle') return;
  nextVisitorIn -= dt;
  if (nextVisitorIn <= 0) callVisitor();
}

// ---------- day and night ----------
// Asma's birthday: party hats, a tiara and balloons in the tank all day on 23 December.
function tickParty() {
  const party = birthdayStatus().phase === 'today';
  if (party === state.party) return;
  state.party = world.party = party;
}

// The birthday letter's last button: the fish throw her a party and Asma dives in.
export function celebrateBirthday() {
  world.balloonBurst = world.time;
  celebrateAnniversary('Happy birthday to me! 🎂', BIRTHDAY_LINES);
  sfx('birthday');
}

function tickDaylight() {
  const phase = phaseFor(state.settings.tankTime);
  if (phase === state.daylight) return;
  state.daylight = phase;
  world.lightTarget = PHASE_LIGHT[phase].light;
  world.duskTarget = PHASE_LIGHT[phase].dusk;
}

// Tapping the sun/moon badge steps through the looks; Settings can hand it back to the clock.
// Light or put out the night lantern. It only glows when the tank is dark.
export function toggleLantern() {
  const l = world.lantern;
  l.on = !l.on;
  if (l.on) {
    const { minX, maxX } = world.bounds;
    l.pos.set(minX + (maxX - minX) * (0.35 + Math.random() * 0.3), 0.1 + Math.random() * 0.6, 0.2);
  }
  state.lanternOn = l.on;
  sfx(l.on ? 'chime' : 'plop');
  emit();
}

export function cycleTankTime() {
  const order = ['day', 'sunset', 'night'];
  setSetting('tankTime', order[(order.indexOf(state.daylight) + 1) % order.length]);
}

// Slow stat changes, run once per second (cheap, and keeps UI meters fresh).
export function tickStats(dt) {
  const weakened = [];
  for (const f of state.settings.observeMode ? [] : [...state.fish]) {
    const appetite = PERSONALITIES[f.personality]?.appetite ?? 1;
    f.fullness = Math.max(0, f.fullness - dt * FULL_DECAY); // tummies still empty, so food is welcome
    if (!world.hungerOn) {
      // Hungry fish off: no begging, no starving; they just live and eat when food comes.
      f.hunger = Math.max(0, f.hunger - dt * HUNGER_RATE * 2);
      f.health = Math.min(1, f.health + dt * HEALTH_REGEN);
      f.warned = false;
      continue;
    }
    f.hunger = Math.min(1, f.hunger + dt * HUNGER_RATE * appetite);
    if (f.hunger >= 1) f.health = Math.max(0, f.health - dt * HEALTH_DRAIN);
    else f.health = Math.min(1, f.health + dt * HEALTH_REGEN);

    if (f.health <= 0) {
      killFish(f);
      continue;
    }
    if (f.health < 0.5 && !f.warned) {
      f.warned = true;
      weakened.push(f.name);
    }
  }
  tickAsma(dt);
  tickShark(dt);
  tickVisitors(dt);
  tickSubmarine(dt);
  tickRain();
  tickSpawning(dt);
  tickNest();
  tickOceansDay();
  tickVisitDays();
  tickClamPearl(dt);
  tickHideAndSeek(dt);
  tickPartners();
  tickDaylight();
  tickParty();
  if (weakened.length === 1) toast(`${weakened[0]} is very weak from hunger! Please feed soon.`, '🥺', 4500);
  else if (weakened.length > 1) toast(`${weakened.length} fish are very weak from hunger! Please feed them soon.`, '🥺', 4500);
  emit();
}
