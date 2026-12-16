import * as THREE from 'three';
import { SPECIES, PERSONALITIES } from '../data/species';
import { world, queueEffect } from './world';

let greetNext = 0; // hands out places in the morning line-up
import { sharkActive } from './sharkBrain';

const tmp = new THREE.Vector3();
const desired = new THREE.Vector3();
const forward = new THREE.Vector3();

const rand = (a, b) => a + Math.random() * (b - a);

// Pets are drawn at about two thirds of their old cartoon size, so they share the tank with the
// reef instead of filling it.
const PET_SCALE = 0.68;

export function fishScale(fish) {
  return SPECIES[fish.species].size * (0.5 + 0.6 * fish.growth) * PET_SCALE;
}

export function createRuntime(fish) {
  const b = world.bounds;
  const pos = fish.spawnAt
    ? fish.spawnAt.clone()
    : new THREE.Vector3(rand(b.minX, b.maxX), rand(b.minY + 0.5, b.maxY - 0.5), rand(b.minZ, b.maxZ - 1));
  const angle = Math.random() * Math.PI * 2;
  return {
    species: fish.species, // so friends can find their own kind
    pos,
    vel: new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.5),
    target: pos.clone(),
    retarget: 0,
    yaw: angle,
    pitch: 0,
    tailPhase: Math.random() * 10,
    bank: 0, // lean into turns
    turnRate: 0, // eased yaw speed: the head leads into a turn
    tempo: rand(0.85, 1.18), // every fish has its own rhythm
    breathRate: rand(1.4, 2.2),
    stroke: rand(0, 1), // seconds left in this burst or glide
    bursting: true,
    thrust: 0.6, // eased 0..1: strong tail beats in a burst, almost still in a glide
    hover: 0, // seconds left hanging in place, sculling the fins
    startle: 0, // seconds left darting away from a tap
    startleDir: new THREE.Vector3(),
    flinchSide: 1, // which way the body bends in a C-start
    following: 0, // seconds left trailing the finger or cursor
    followCool: rand(0, 6),
    lastStartle: -Infinity,
    look: new THREE.Vector3(), // what the fish is glancing at
    lookTime: 0,
    nextLook: rand(3, 9),
    glance: 0,
    buddy: null, // another fish to swim beside for a while
    buddyTime: 0,
    nextBuddy: rand(15, 40),
    wiggle: 0,
    squint: 0,
    happyTimer: 0,
    nextSleep: rand(45, 120),
    sleeping: 0,
    nextCurious: rand(6, 20),
    curious: 0,
    fullNotice: 0,
    emote: null,
    seeking: null,
    scared: 0, // seconds left fleeing from the shark
    fainted: 0, // seconds left floating dazed after the shark reached it
    faint: 0, // eased 0..1 used to turn the fish belly-up
    puff: 0, // pufferfish only: eased 0..1 from slim to spiky ball
    puffUp: 0, // seconds left puffed after a tap
    // Each fish circles Asma on its own little orbit.
    orbit: { angle: Math.random() * Math.PI * 2, radius: rand(1.3, 2.3), dir: Math.random() < 0.5 ? -1 : 1, seed: rand(0, 10) },
  };
}

// The day's rhythm: brisk in the morning, lazy after lunch, slow at night.
let paceAt = -1;
let pace = 1;
function routinePace() {
  if (world.time - paceAt > 30 || paceAt < 0) {
    paceAt = world.time;
    const h = new Date().getHours();
    pace = h >= 6 && h < 11 ? 1.08 : h >= 13 && h < 16 ? 0.85 : 1;
  }
  return pace * (0.75 + 0.25 * world.light);
}

function pickWanderTarget(rt, fish, mood) {
  const b = world.bounds;
  const t = rt.target;
  rt.anemone = false;
  rt.resting = false;
  // Fresh lines in the sand: a curious fish noses down to see what was written.
  const art = world.sandArt;
  if (world.time - art.time < 15 && mood !== 'sleepy' && Math.random() < 0.35) {
    t.set(art.x + rand(-0.5, 0.5), world.floorY + rand(0.45, 0.8), art.z + rand(-0.2, 0.3));
    rt.look.set(art.x, world.floorY, art.z);
    rt.lookTime = 3;
    rt.retarget = rand(3, 5) / rt.tempo;
    return;
  }
  const lamp = world.lantern;
  if (lamp.glow > 0.4 && mood !== 'scared' && Math.random() < 0.7) {
    // The night lantern: drift slowly round its warm glow, like fish under a dock light.
    const a = Math.random() * Math.PI * 2;
    const r = rand(0.7, 1.6);
    t.set(lamp.pos.x + Math.cos(a) * r, lamp.pos.y + rand(-0.5, 0.5), lamp.pos.z + Math.sin(a) * r * 0.6);
    rt.look.copy(lamp.pos);
    rt.lookTime = 3;
    rt.retarget = rand(3, 6) / rt.tempo;
    return;
  }
  if (mood === 'sleepy' && world.light < 0.4) {
    // Night: tuck in beside the coral to sleep, like real reef fish.
    const beds = CORAL_BEDS.filter(([x]) => x > b.minX + 0.4 && x < b.maxX - 0.4);
    const [x, z] = beds.length ? beds[Math.floor(Math.random() * beds.length)] : [rand(b.minX, b.maxX) * 0.8, b.minZ];
    t.set(x + rand(-0.4, 0.4), world.floorY + rand(0.75, 1.25), z + rand(0.5, 0.8));
  } else if (mood === 'sleepy') {
    t.set(rand(b.minX, b.maxX) * 0.8, b.minY + rand(0.1, 0.6), rand(b.minZ, b.maxZ - 1));
  } else if (mood === 'hungry' || mood === 'weak') {
    // Come up to the "glass" and beg, near where the fish already is.
    const y = mood === 'weak' ? rand(-1.8, -0.8) : rand(-0.6, 1.2);
    t.set(THREE.MathUtils.clamp(rt.pos.x + rand(-1.5, 1.5), b.minX, b.maxX), y, b.maxZ);
  } else if (mood === 'curious' && (world.observe || !world.hungerOn)) {
    // Free-living fish: go and inspect something on the reef instead of coming to the glass.
    inspectSomething(rt, b);
  } else if (mood === 'curious') {
    t.set(rand(-2, 2) * Math.min(1, b.maxX / 4), rand(-0.3, 1), b.maxZ);
  } else if (fish.species === 'clownfish' && world.nest && Math.random() < 0.5) {
    // Dad clownfish guards the eggs and fans them with his fins.
    t.set(world.nest.x + 0.15, world.nest.y + 0.3, world.nest.z + 0.4);
    rt.anemone = true;
    rt.look.copy(world.nest);
    rt.lookTime = 6;
  } else if (fish.species === 'clownfish' && Math.random() < 0.35 && visitAnemone(rt, b)) {
    // Clownfish snuggle into their anemone home now and then.
  } else if (Math.random() < 0.12 && world.light > 0.4) {
    // Rest a while in the shade beside a coral head, the way reef fish idle between swims.
    const beds = CORAL_BEDS.filter(([x]) => x > b.minX + 0.4 && x < b.maxX - 0.4);
    if (beds.length) {
      const [x, z] = beds[Math.floor(Math.random() * beds.length)];
      t.set(x + rand(-0.5, 0.5), world.floorY + rand(0.9, 1.5), z + rand(0.6, 1));
      rt.resting = true;
    }
  } else if (Math.random() < 0.28 && rt.hover <= 0) {
    // Real fish often just hang in the water for a moment, fins sculling.
    rt.hover = rand(2.5, 6) / rt.tempo;
    t.copy(rt.pos);
  } else {
    // Explore onwards from here, roughly the way it is facing, inside its favourite layer.
    const zone = ZONES[fish.species] || ZONES.default;
    const shy = fish.personality === 'shy';
    const heading = rt.yaw + rand(-1.1, 1.1) + (Math.random() < 0.2 ? Math.PI : 0);
    const reach = rand(1.6, 4.2);
    const lowY = THREE.MathUtils.lerp(b.minY, b.maxY, zone[0]);
    const highY = THREE.MathUtils.lerp(b.minY, b.maxY, zone[1]);
    t.set(
      THREE.MathUtils.clamp(rt.pos.x + Math.sin(heading) * reach, b.minX + 0.3, b.maxX - 0.3),
      THREE.MathUtils.clamp(rt.pos.y + rand(-0.9, 0.9), lowY, highY),
      THREE.MathUtils.clamp(rt.pos.z + Math.cos(heading) * reach * 0.6, b.minZ, shy ? (b.minZ + b.maxZ) / 2 : b.maxZ - 0.5),
    );
  }
  rt.retarget = rand(4, 9) / rt.tempo;
}

// Coral heads (Coral.jsx) where fish tuck in for the night: [x, z].
const CORAL_BEDS = [
  [-6.2, -2.2],
  [5.6, -2.8],
  [-1.6, -2.6],
  [2.2, -2.6],
  [-5, -3.2],
  [4.8, 0.2],
  [0.6, -3.4],
  [3.2, -1.2],
];

// Where in the water (0 = floor, 1 = top) each species likes to be, and how stately it swims.
const ZONES = {
  default: [0.15, 0.9],
  clownfish: [0.05, 0.55],
  blueTang: [0.3, 0.95],
  yellowTang: [0.25, 0.85],
  angelfish: [0.3, 0.85],
  batfish: [0.35, 0.95],
  betta: [0.55, 1.0],
  pufferfish: [0.0, 0.45],
};
const PACE = { angelfish: 0.8, batfish: 0.78, betta: 0.85, pufferfish: 0.8 };

// Something interesting on the reef: a neighbour animal or another fish.
function inspectSomething(rt, b) {
  const spots = [world.crabPos, world.octopusPos];
  for (const other of world.runtime.values()) if (other !== rt) spots.push(other.pos);
  const p = spots[Math.floor(Math.random() * spots.length)];
  if (!p || p.y < -20) {
    rt.target.set(rand(b.minX, b.maxX), rand(b.minY + 0.3, b.maxY), rand(b.minZ, b.maxZ - 0.5));
    return;
  }
  rt.target.set(p.x + rand(-0.6, 0.6), Math.max(p.y + 0.5, b.minY + 0.2), p.z + rand(0.3, 0.8));
  rt.look.copy(p);
  rt.lookTime = 3;
}

// The anemones in Coral.jsx; clownfish only visit one that is on screen.
const ANEMONES = [
  [-3.4, -0.8],
  [6.4, 1.2],
];
function visitAnemone(rt, b) {
  const homes = ANEMONES.filter(([x]) => x > b.minX + 0.3 && x < b.maxX - 0.3);
  if (!homes.length) return false;
  const [x, z] = homes[Math.floor(Math.random() * homes.length)];
  rt.target.set(x + rand(-0.15, 0.15), world.floorY + 0.95, z + rand(-0.1, 0.1));
  rt.anemone = true;
  return true;
}

function nearestPellet(rt, mouth) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.pellets) {
    if (!p.active || p.dragging) continue;
    const pinged = world.time - p.ping < 4;
    const sense = pinged ? 14 : 7;
    const d = p.pos.distanceTo(mouth);
    if (d < sense && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best ? { pellet: best, dist: bestD } : null;
}

/**
 * Advances one fish by dt seconds. Returns the pellet it ate this frame, if any.
 */
export function updateFish(fish, rt, dt, mates) {
  const persona = PERSONALITIES[fish.personality] || PERSONALITIES.playful;
  const scale = fishScale(fish);
  const bodyLen = SPECIES[fish.species].body[2];

  forward.set(Math.sin(rt.yaw), 0, Math.cos(rt.yaw));
  const mouth = tmp.copy(rt.pos).addScaledVector(forward, bodyLen * scale * 0.95);

  // --- timers & moods ---
  rt.happyTimer = Math.max(0, rt.happyTimer - dt);
  rt.fullNotice = Math.max(0, rt.fullNotice - dt);
  const wantsFood = fish.fullness < 0.95;
  const food = nearestPellet(rt, mouth);

  if (rt.sleeping > 0) {
    rt.sleeping -= dt;
    if (fish.hunger > 0.8 || (food && wantsFood && food.dist < 5)) rt.sleeping = 0;
  } else {
    // Night makes everyone drowsy: naps come about 2.5 times as often in the dark.
    rt.nextSleep -= dt * persona.sleepiness * (1 + (1 - world.light) * 1.5);
    if (rt.nextSleep <= 0) {
      rt.nextSleep = rand(70, 140);
      if (fish.hunger < 0.6 && fish.health > 0.5 && !food && world.lantern.glow < 0.4) {
        rt.sleeping = rand(10, 16) * (1 + (1 - world.light) * 3); // long sleeps at night
        rt.retarget = 0;
      }
    }
  }

  if (rt.curious > 0) rt.curious -= dt;
  else {
    rt.nextCurious -= dt * persona.curiosity;
    if (rt.nextCurious <= 0) {
      rt.nextCurious = rand(18, 40);
      if (rt.sleeping <= 0) {
        rt.curious = rand(5, 8);
        rt.retarget = 0;
      }
    }
  }

  // The shark: fish near it, or the one it is chasing, flee in a panic.
  const shark = world.shark;
  rt.fainted = Math.max(0, rt.fainted - dt);
  rt.scared = Math.max(0, rt.scared - dt);
  if (sharkActive() && rt.fainted <= 0) {
    const chased = shark.phase === 'chasing' && shark.targetId === fish.id;
    if (chased || rt.pos.distanceTo(shark.pos) < 3.8) rt.scared = chased ? 2 : Math.max(rt.scared, 1.6);
  }
  const panicking = rt.scared > 0 || rt.fainted > 0;
  if (panicking) rt.sleeping = 0;

  const asma = world.asma;
  const withAsma = asma.phase === 'playing' && fish.health >= 0.3;
  if (withAsma) rt.sleeping = 0; // nobody naps when Asma visits
  const seeking = wantsFood && food && rt.sleeping <= 0 && !panicking ? food.pellet : null;
  rt.seeking = seeking;
  // After she leaves, fish take turns asking for her at the glass.
  const missing = false; // fish no longer beg for Asma at the glass

  let mood = 'happy';
  if (rt.sleeping > 0) mood = 'sleepy';
  else if (fish.health < 0.5 && !seeking && !world.observe && world.hungerOn) mood = 'weak';
  else if (seeking) mood = 'hungry';
  else if (withAsma) mood = 'playing';
  else if (fish.hunger > 0.65 && !world.observe && world.hungerOn) mood = 'hungry';
  else if (missing) mood = 'missing';
  else if (rt.curious > 0) mood = 'curious';
  if (rt.happyTimer > 0) mood = 'happy';
  if (rt.fainted > 0) mood = 'fainted';
  else if (rt.scared > 0) mood = 'scared';
  if (fish.mood !== mood) {
    if (mood !== 'happy') rt.retarget = 0;
    fish.mood = mood;
  }

  // --- eating ---
  let ate = null;
  if (seeking && food.dist < 0.3 + 0.25 * scale) {
    ate = seeking;
    rt.happyTimer = 2.2;
    rt.retarget = 0;
  } else if (!wantsFood && food && food.dist < 2.2 && rt.fullNotice <= 0) {
    rt.fullNotice = 7;
    rt.emoteOverride = { type: 'full', time: 2.5 };
  }

  // The once-a-day hello: everyone lines up loosely at the front, faces you and gets happy.
  const gr = world.greeting;
  if (world.time > gr.start && world.time < gr.end && !panicking && !withAsma) {
    if (rt.greetSlot === undefined || rt.greetFor !== gr.start) {
      rt.greetFor = gr.start;
      rt.greetSlot = greetNext++ % Math.max(1, world.runtime.size);
      rt.greetHearts = false;
    }
    const n = Math.max(1, world.runtime.size);
    const b = world.bounds;
    const span = Math.min(3.2, b.maxX - 0.6);
    const k = n === 1 ? 0.5 : rt.greetSlot / (n - 1);
    rt.target.set(-span + k * span * 2, 0.15 + Math.sin(k * Math.PI * 3) * 0.45, b.maxZ - 0.35);
    rt.look.set(rt.pos.x * 0.5, rt.pos.y, 12);
    rt.lookTime = 1;
    rt.hover = 0;
    rt.sleeping = 0;
    rt.following = 0;
    rt.retarget = 0.5;
    if (!rt.greetHearts && world.time > gr.start + 2.8) {
      rt.greetHearts = true;
      rt.happyTimer = Math.max(rt.happyTimer, 3);
      queueEffect('hearts', rt.pos, 2);
    }
  }

  // An anemone was touched: a clownfish nearby dashes home to it, the way they do when worried.
  const rf = world.reefTouch;
  if (fish.species === 'clownfish' && rf.time > (rt.reefSeen ?? -Infinity) && world.time - rf.time < 0.3) {
    rt.reefSeen = rf.time;
    const home = ANEMONES.find(([x, z]) => Math.hypot(x - rf.x, z - rf.z) < 0.6);
    if (home && Math.hypot(rt.pos.x - home[0], rt.pos.z - home[1]) < 6 && !panicking) {
      rt.target.set(home[0], world.floorY + 0.85, home[1]);
      rt.anemone = true;
      rt.hover = 0;
      rt.following = 0;
      rt.retarget = 6;
      rt.stroke = 0.8;
      rt.bursting = true;
    }
  }

  // A tap in the water close by: a quick C-shaped flinch away, then calm again.
  const st = world.startle;
  if (st.time > rt.lastStartle && world.time - st.time < 0.2) {
    rt.lastStartle = st.time;
    const d = rt.pos.distanceTo(st.pos);
    if (d < 3.2 && !panicking) {
      rt.startle = rand(0.45, 0.7);
      rt.startleDir.subVectors(rt.pos, st.pos).setY(0.2).normalize();
      rt.flinchSide = rt.startleDir.x * Math.cos(rt.yaw) - rt.startleDir.z * Math.sin(rt.yaw) > 0 ? 1 : -1;
      rt.following = 0;
      rt.hover = 0;
      rt.sleeping = 0;
      rt.retarget = rt.startle + rand(0.3, 1);
    }
  }
  rt.startle = Math.max(0, rt.startle - dt);

  // A finger (or cursor) moving in the water: curious fish come over and trail it, the way real
  // fish follow a finger along the glass. A fast swipe right at them makes them flinch instead.
  const fg = world.finger;
  const fingerLive = world.time - fg.time < 1.6;
  rt.followCool = Math.max(0, rt.followCool - dt);
  const free = !panicking && !seeking && !withAsma && rt.sleeping <= 0 && rt.startle <= 0;
  if (rt.following > 0) {
    rt.following -= dt;
    if (!fingerLive || !free) rt.following = 0;
    if (rt.following <= 0) rt.followCool = rand(8, 18);
  } else if (fingerLive && free && rt.followCool <= 0 && rt.pos.distanceTo(fg.pos) < 5.5 && Math.random() < dt * 0.9 * persona.curiosity) {
    let n = 0;
    for (const o of world.runtime.values()) if (o.following > 0) n++;
    if (n < (world.observe ? 5 : 3)) {
      rt.following = rand(5, 10);
      rt.hover = 0;
      rt.buddy = null;
    } else rt.followCool = rand(2, 5);
  }
  if (fingerLive && fg.speed > 7 && rt.startle <= 0 && !panicking && rt.pos.distanceTo(fg.pos) < 1.4) {
    rt.startle = rand(0.4, 0.6);
    rt.startleDir.subVectors(rt.pos, fg.pos).setY(0.15).normalize();
    rt.flinchSide = rt.startleDir.x * Math.cos(rt.yaw) - rt.startleDir.z * Math.sin(rt.yaw) > 0 ? 1 : -1;
    rt.hover = 0;
    rt.following = 0;
    rt.followCool = rand(4, 8);
  }

  // Glances: now and then the head turns towards something nearby.
  rt.lookTime = Math.max(0, rt.lookTime - dt);
  rt.nextLook -= dt;
  if (rt.nextLook <= 0) {
    rt.nextLook = rand(4, 11);
    let best = null;
    let bestD = 4;
    for (const other of mates) {
      if (other === rt) continue;
      const d = other.pos.distanceTo(rt.pos);
      if (d < bestD) {
        best = other.pos;
        bestD = d;
      }
    }
    if (food && food.dist < 6) best = food.pellet.pos;
    if (best) {
      rt.look.copy(best);
      rt.lookTime = rand(1.2, 2.6);
    }
  }

  // Friends: two fish sometimes swim side by side for a while.
  rt.buddyTime = Math.max(0, rt.buddyTime - dt);
  if (rt.buddyTime <= 0) rt.buddy = null;
  // At sunset fish gather in loose groups, as reef fish do before night.
  rt.nextBuddy -= dt * (1 + world.dusk * 1.5);
  if (rt.nextBuddy <= 0) {
    rt.nextBuddy = rand(25, 60);
    const others = [...world.runtime.values()].filter((o) => o !== rt && o.buddy !== rt);
    // Same kind first: two tangs or two clownfish drift along together like a little shoal.
    const kin = others.filter((o) => o.species === fish.species);
    const pool = kin.length && Math.random() < 0.7 ? kin : others;
    if (pool.length) {
      rt.buddy = pool[Math.floor(Math.random() * pool.length)];
      rt.buddyTime = rand(8, 16) * (1 + world.dusk);
    }
  }
  rt.hover = Math.max(0, rt.hover - dt);

  // --- choose where to go ---
  rt.retarget -= dt;
  // A clownfish that reached its anemone stays and snuggles for a while.
  if (rt.anemone && !seeking && rt.pos.distanceTo(rt.target) < 0.8) {
    rt.anemone = false;
    rt.linger = rand(5, 8);
    rt.retarget = rt.linger;
    rt.hover = rt.linger; // stay put, fins sculling
    world.partnerEvents.push('anemone');
  }
  if (rt.resting && !seeking && rt.pos.distanceTo(rt.target) < 0.7) {
    rt.resting = false;
    rt.hover = rand(4, 8) / rt.tempo;
    rt.retarget = rt.hover;
  }
  if (rt.linger > 0) rt.linger -= dt;
  if (withAsma && !seeking) {
    // Circle around Asma at chest height.
    const o = rt.orbit;
    o.angle += dt * 0.55 * o.dir;
    rt.target.set(
      asma.pos.x + Math.cos(o.angle) * o.radius,
      asma.pos.y + 0.7 + Math.sin(o.angle * 0.8 + o.seed) * 0.5,
      asma.pos.z + Math.sin(o.angle) * o.radius * 0.7,
    );
    rt.retarget = 1;
  } else if (panicking) {
    rt.retarget = 0; // pick a fresh calm spot once the fright is over
  } else if (!seeking && world.cleaning?.fishId === fish.id && world.time < world.cleaning.until) {
    // Invited to the cleaning station: hover still above the shrimp with fins spread.
    rt.target.copy(world.cleaning.pos);
    rt.retarget = 1;
  } else if (rt.following > 0) {
    // Trail the finger at a polite distance: shy fish hang back, playful ones come close.
    const keep = fish.personality === 'shy' ? 1.7 : fish.personality === 'playful' ? 0.55 : 0.9;
    rt.target.subVectors(rt.pos, fg.pos).setY(0);
    if (rt.target.lengthSq() < 1e-4) rt.target.set(rt.orbit.dir, 0, 0);
    rt.target.normalize().multiplyScalar(keep).add(fg.pos);
    rt.target.y += Math.sin(world.time * 1.3 + rt.orbit.seed) * 0.2;
    rt.look.copy(fg.pos);
    rt.lookTime = 1;
    rt.retarget = 1;
  } else if (!seeking && mood === 'happy' && rt.buddy && rt.hover <= 0 && !(rt.linger > 0)) {
    // Swim beside the friend, a little to one side.
    rt.target.set(rt.buddy.pos.x + rt.orbit.dir * 0.9, rt.buddy.pos.y + 0.25, rt.buddy.pos.z + 0.4);
    rt.retarget = 1;
  } else if (!seeking && (rt.retarget <= 0 || (mood === 'happy' && !(rt.linger > 0) && rt.pos.distanceTo(rt.target) < 0.8))) {
    pickWanderTarget(rt, fish, mood);
  }
  const goal = seeking ? seeking.pos : rt.target;

  // Burst and glide: a few strong tail strokes, then coasting, like real reef fish.
  rt.stroke -= dt * rt.tempo;
  if (rt.stroke <= 0) {
    rt.bursting = !rt.bursting;
    rt.stroke = rt.bursting ? rand(0.5, 1.1) : rand(0.6, 1.8);
  }
  const relaxed = mood === 'happy' || mood === 'curious';
  const thrustGoal = !relaxed || seeking ? 0.85 : rt.hover > 0 ? 0.05 : rt.bursting ? 1 : 0.12;
  rt.thrust += (thrustGoal - rt.thrust) * (1 - Math.exp(-dt * (thrustGoal > rt.thrust ? 6 : 2)));

  let speed = 1.0 * persona.speed * rt.tempo * (PACE[fish.species] || 1) * routinePace();
  if (relaxed && !seeking) speed *= 0.5 + 0.75 * rt.thrust;
  if (mood === 'sleepy') speed = 0.28;
  else if (seeking) speed = 2.1 * Math.min(1.2, persona.speed);
  else if (mood === 'hungry') speed = 1.25;
  else if (mood === 'weak') speed = 0.5;
  else if (mood === 'playing') speed = 1.5;
  if (rt.happyTimer > 0) speed *= 1.3;
  speed *= 0.55 + 0.45 * Math.min(1, fish.health * 2); // starving fish run out of energy

  desired.subVectors(goal, rt.pos);
  const distToGoal = desired.length();
  const atGlass = !seeking && !world.observe && (mood === 'hungry' || mood === 'weak' || mood === 'missing' || (mood === 'curious' && world.hungerOn)) && distToGoal < 1;
  if (rt.held > 0 && !panicking) {
    // Held by a finger: stay, turn to face whoever is holding, fins sculling softly.
    desired.set(Math.sin(world.time * 0.8 + rt.tailPhase) * 0.04, 0, 0.18);
    rt.look.set(rt.pos.x * 0.3, rt.pos.y, 12);
    rt.lookTime = 1;
    rt.hover = 0.5;
  } else if (mood === 'fainted') {
    // Dazed: drift slowly down, barely moving.
    desired.set(Math.sin(world.time * 0.8 + rt.tailPhase) * 0.05, -0.3, 0);
  } else if (mood === 'scared') {
    // Dart away from the shark, curving sideways so fish don't get pinned against the glass.
    desired.subVectors(rt.pos, shark.pos);
    desired.y *= 0.5;
    const side = rt.orbit.dir;
    desired.normalize();
    desired.x += -desired.z * 0.7 * side;
    desired.z += desired.x * 0.7 * side - 0.2;
    desired.normalize().multiplyScalar(2.9 * Math.min(1.15, persona.speed) * (0.6 + 0.4 * fish.health));
  } else if (rt.startle > 0) {
    // Flinch: a fast dart away from the splash.
    desired.copy(rt.startleDir).multiplyScalar(3.4);
  } else if (rt.hover > 0 && !seeking && relaxed) {
    // Hang in the water: drift with the current, a tiny bob.
    desired.copy(world.current).multiplyScalar(0.6);
    desired.y += Math.sin(world.time * 0.6 + rt.tailPhase) * 0.04;
  } else if (atGlass) {
    // Hover facing the viewer.
    desired.set(Math.sin(world.time * 0.7 + rt.tailPhase) * 0.15, 0, 0.25);
  } else {
    // Steer towards the point aimed at by the mouth, not the body centre.
    if (seeking) desired.addScaledVector(forward, -bodyLen * scale * 0.6);
    // Followers ease to a stop beside the finger instead of circling it.
    const settle = rt.following > 0 ? Math.min(1, distToGoal / 1.2) * 1.3 : Math.min(1, 0.35 + distToGoal / 1.5);
    desired.normalize().multiplyScalar(speed * settle);
  }

  // Keep personal space proportional to both fishes' sizes.
  rt.radius = bodyLen * scale;
  for (const other of mates) {
    if (other === rt) continue;
    const dx = rt.pos.x - other.pos.x;
    const dy = rt.pos.y - other.pos.y;
    const dz = rt.pos.z - other.pos.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const minD = (rt.radius + (other.radius || 0.8)) * 1.15;
    if (d < minD && d > 1e-3) {
      const push = ((minD - d) / minD) * 2.2 / d;
      desired.x += dx * push;
      desired.y += dy * push * 0.6;
      desired.z += dz * push;
    }
  }

  // Make way for the submarine.
  if (world.sub.phase !== 'idle') {
    const dx = rt.pos.x - world.sub.pos.x;
    const dy = rt.pos.y - world.sub.pos.y;
    const dz = rt.pos.z - world.sub.pos.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const room = 1.3 + rt.radius;
    if (d < room && d > 1e-3) {
      const k = ((room - d) / room) * 3 / d;
      desired.x += dx * k;
      desired.y += dy * k;
      desired.z += dz * k;
    }
  }

  // Gentle vertical bob makes paths feel organic.
  desired.y += Math.sin(world.time * 0.9 + rt.tailPhase * 0.3) * 0.12;

  const turn = rt.startle > 0 ? 7 : mood === 'scared' ? 4 : seeking ? 3 : mood === 'sleepy' || mood === 'fainted' ? 0.8 : 1.6;
  rt.vel.lerp(desired, 1 - Math.exp(-dt * turn));
  rt.pos.addScaledVector(rt.vel, dt);

  // Soft walls.
  const b = world.bounds;
  const floor = seeking || mood === 'fainted' ? world.floorY + 0.25 : b.minY;
  rt.pos.x = THREE.MathUtils.clamp(rt.pos.x, b.minX - 0.3, b.maxX + 0.3);
  rt.pos.y = THREE.MathUtils.clamp(rt.pos.y, floor, b.maxY + 0.2);
  rt.pos.z = THREE.MathUtils.clamp(rt.pos.z, b.minZ - 0.3, b.maxZ + 0.4);

  // --- orientation & animation parameters ---
  const flatSpeed = Math.hypot(rt.vel.x, rt.vel.z);
  if (flatSpeed > 0.02) {
    const targetYaw = Math.atan2(rt.vel.x, rt.vel.z);
    let dy = targetYaw - rt.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const step = dy * (1 - Math.exp(-dt * 5));
    rt.yaw += step;
    rt.turnRate += (step / Math.max(dt, 1e-3) - rt.turnRate) * (1 - Math.exp(-dt * 6));
    // Lean into the turn like a real fish, more when swimming fast.
    const lean = THREE.MathUtils.clamp(-dy * 0.55 * Math.min(1, flatSpeed), -0.5, 0.5);
    rt.bank += (lean - rt.bank) * (1 - Math.exp(-dt * 3));
  } else {
    rt.bank *= Math.exp(-dt * 3);
    rt.turnRate *= Math.exp(-dt * 4);
  }
  const targetPitch = THREE.MathUtils.clamp(-Math.atan2(rt.vel.y, flatSpeed + 0.2), -0.6, 0.6);
  rt.pitch += (targetPitch - rt.pitch) * (1 - Math.exp(-dt * 4));

  const swimSpeed = rt.vel.length();
  // The tail beats fast in a burst and nearly stops in a glide; a startled fish thrashes.
  const tailRate = mood === 'sleepy' ? 2 : (2.2 + rt.thrust * 6 + swimSpeed * 2.5 + (rt.startle > 0 ? 8 : 0)) * rt.tempo;
  rt.tailPhase += dt * tailRate;
  const wiggleTarget = (mood === 'hungry' && atGlass) || rt.happyTimer > 0 || mood === 'scared' ? 1 : 0;
  rt.wiggle += (wiggleTarget - rt.wiggle) * (1 - Math.exp(-dt * 4));
  rt.faint += ((mood === 'fainted' ? 1 : 0) - rt.faint) * (1 - Math.exp(-dt * 4));
  rt.puffUp = Math.max(0, rt.puffUp - dt);
  const puffed = mood === 'scared' || mood === 'fainted' || rt.puffUp > 0 ? 1 : 0;
  rt.puff += (puffed - rt.puff) * (1 - Math.exp(-dt * (puffed ? 7 : 1.5))); // fast to puff, slow to shrink
  rt.squint += ((mood === 'sleepy' || mood === 'fainted' ? 1 : 0) - rt.squint) * (1 - Math.exp(-dt * 3));

  // --- emote bubble ---
  if (rt.emoteOverride) {
    rt.emoteOverride.time -= dt;
    if (rt.emoteOverride.time <= 0) rt.emoteOverride = null;
  }
  if (rt.emoteOverride) rt.emote = rt.emoteOverride.type;
  else if (mood === 'fainted') rt.emote = 'fainted';
  else if (mood === 'scared') rt.emote = 'scared';
  else if (rt.happyTimer > 0) rt.emote = 'love';
  else if (mood === 'sleepy') rt.emote = 'sleepy';
  else if (mood === 'weak') rt.emote = 'weak';
  else if (mood === 'hungry' && !seeking) rt.emote = 'hungry';
  else if (mood === 'curious' && atGlass) rt.emote = 'curious';
  else if (rt.following > 0 && distToGoal < 0.8 && Math.sin(world.time * 0.9 + rt.orbit.seed) > 0.2) rt.emote = 'curious';
  else if (mood === 'missing' && atGlass) rt.emote = 'miss';
  else if (mood === 'playing' && Math.sin(world.time * 0.7 + rt.orbit.seed) > 0.75) rt.emote = 'playing';
  else rt.emote = null;

  return ate;
}
