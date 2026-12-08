import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import { world, queueEffect } from '../sim/world';
import { openLoveCoral, sfx, toast, getState } from '../state/store';
import { loveStatus } from '../data/love';
import { sandY, LOVE_CORAL_SPOT } from './reefLayout';

const SPOT = LOVE_CORAL_SPOT;
const CELEBRATED = 'my-little-ocean:coral-day';

// Branch tips of the coral, where the blooms open: twelve for the months of a year (lowest first),
// and five crown tips for the golden year blooms.
const TIPS = [
  [-0.55, 0.55, 0.1],
  [0.55, 0.6, -0.05],
  [-0.4, 0.85, -0.2],
  [0.42, 0.9, 0.2],
  [-0.72, 0.95, 0.05],
  [0.75, 1.0, -0.1],
  [-0.22, 1.1, 0.25],
  [0.25, 1.15, -0.25],
  [-0.5, 1.25, -0.05],
  [0.52, 1.3, 0.1],
  [-0.12, 1.4, -0.1],
  [0.15, 1.45, 0.12],
];
// Blooms fill the highest tips first, where they show best.
const BLOOM_TIPS = [...TIPS].sort((a, b) => b[1] - a[1]);
const CROWN = [
  [0, 1.62, 0],
  [-0.32, 1.55, 0.05],
  [0.34, 1.57, -0.05],
  [-0.15, 1.5, -0.25],
  [0.17, 1.52, 0.25],
];

// A tiny glowing lily bloom: six petals around a bright heart.
function Bloom({ kit, pos, gold, isNew }) {
  const g = useRef();
  const seed = useMemo(() => Math.random() * 6, []);
  useFrame(() => {
    const t = world.time;
    const s = (gold ? 0.55 : 0.4) * (1 + Math.sin(t * 1.5 + seed) * 0.05);
    g.current.scale.setScalar(isNew ? s * (1 + Math.max(0, Math.sin(t * 3)) * 0.2) : s);
    g.current.rotation.y = t * 0.2 + seed;
  });
  const mat = gold ? kit.gold : kit.bloom;
  // Tilted towards the viewer, so the open flower faces the glass.
  return (
    <group position={pos} rotation={[1.1, 0, 0]}>
      <group ref={g}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} geometry={kit.petal} material={mat} rotation={[0.45, (i * Math.PI) / 3, 0]} />
        ))}
        <mesh geometry={kit.ball} material={kit.heart} scale={0.35} />
      </group>
    </group>
  );
}

// "Our love coral": a pink-gold coral that grows one glowing bloom for every month Asma and Saimun
// have been married; each full year turns into one big golden bloom at the top. On the monthly
// anniversary, the newest bloom opens with a sparkle. Tap it to see how long they've been together.
export default function LoveCoral() {
  const [love, setLove] = useState(() => loveStatus());
  useEffect(() => {
    const id = setInterval(() => setLove(loveStatus()), 60000);
    return () => clearInterval(id);
  }, []);
  const kit = useMemo(() => {
    const petal = new THREE.SphereGeometry(1, 10, 6);
    petal.scale(0.35, 0.08, 0.9);
    petal.translate(0, 0, 0.75);
    return {
      petal,
      ball: new THREE.SphereGeometry(1, 12, 10),
      branch: new THREE.CapsuleGeometry(0.06, 1, 4, 8),
      coral: new THREE.MeshStandardMaterial({ color: '#ff9fbf', roughness: 0.55, emissive: '#ff6fa0', emissiveIntensity: 0.12 }),
      bloom: new THREE.MeshStandardMaterial({ color: '#ffc2dc', emissive: '#ff4f9a', emissiveIntensity: 0.5, roughness: 0.35 }),
      gold: new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffb627', emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.3 }),
      heart: new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#fff0a0', emissiveIntensity: 0.9 }),
      hidden: new THREE.MeshBasicMaterial({ visible: false }),
    };
  }, []);
  useEffect(() => () => Object.values(kit).forEach((x) => x.dispose()), [kit]);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);

  const years = Math.min(CROWN.length, love.years);
  const months = love.months % 12;
  const size = 0.62 + Math.min(0.3, love.months * 0.012); // grows a little taller over the years
  const y = sandY(SPOT.x, SPOT.z);

  // Branches like a real coral: a short trunk splits into three limbs, and each tip grows from the
  // nearest limb.
  const branches = useMemo(() => {
    const seg = (a, b, r = 1) => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return { len, q, r, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] };
    };
    const base = [0, 0.05, 0];
    const trunk = [0, 0.38, 0];
    const limbs = [
      [-0.38, 0.72, 0.02],
      [0.4, 0.76, -0.02],
      [0, 1.0, 0.05],
    ];
    const out = [seg(base, trunk, 1.6), ...limbs.map((l) => seg(trunk, l, 1.25))];
    [...TIPS, CROWN[0]].forEach((tip) => {
      let near = limbs[0];
      limbs.forEach((l) => {
        if (Math.hypot(l[0] - tip[0], l[1] - tip[1], l[2] - tip[2]) < Math.hypot(near[0] - tip[0], near[1] - tip[1], near[2] - tip[2])) near = l;
      });
      out.push(seg(near, tip, 0.8));
    });
    return out;
  }, []);

  // Glow brighter at night, like the fluorescent reef.
  useFrame(() => {
    const night = 1 - world.light;
    kit.bloom.emissiveIntensity = 0.45 + night * 0.6;
    kit.gold.emissiveIntensity = 0.55 + night * 0.6;
    kit.coral.emissiveIntensity = 0.1 + night * 0.3;
  });

  // The monthly anniversary: open the new bloom with a sparkle, once that day.
  useEffect(() => {
    if (!love.isMonthDay) return undefined;
    const key = love.today.toDateString();
    try {
      if (window.localStorage.getItem(CELEBRATED) === key) return undefined;
    } catch {
      // no storage: celebrate anyway
    }
    const id = setTimeout(() => {
      const p = new THREE.Vector3(SPOT.x, y + 1.1 * size, SPOT.z);
      queueEffect('sparkles', p, 24);
      queueEffect('hearts', p, 8);
      sfx('bloom');
      const bn = getState().settings.factLang === 'bn';
      toast(
        bn ? `আমাদের প্রবালে আজ নতুন ফুল ফুটেছে! ${love.months} মাস একসাথে 💞` : `A new bloom opened on our love coral! ${love.months} months together 💞`,
        '🪸',
        5000,
        bn ? 'bn' : '',
      );
      try {
        window.localStorage.setItem(CELEBRATED, key);
      } catch {
        // fine
      }
    }, 3500);
    return () => clearTimeout(id);
  }, [love.isMonthDay, love.today, love.months, size, y]);

  const onClick = (e) => {
    e.stopPropagation();
    sfx('chime');
    queueEffect('hearts', new THREE.Vector3(SPOT.x, y + 1.2 * size, SPOT.z), 4);
    openLoveCoral();
  };

  return (
    <group position={[SPOT.x, y - 0.05, SPOT.z]} scale={size}>
      {/* a rounded base on the sand */}
      <mesh geometry={kit.ball} material={kit.coral} scale={[0.42, 0.18, 0.38]} />
      {branches.map((br, i) => (
        <mesh key={i} geometry={kit.branch} material={kit.coral} position={br.mid} quaternion={br.q} scale={[br.r, br.len, br.r]} />
      ))}
      {/* round tips where blooms have not opened yet */}
      {BLOOM_TIPS.slice(months).map((p, i) => (
        <mesh key={`t${i}`} geometry={kit.ball} material={kit.coral} position={p} scale={0.075} />
      ))}
      {BLOOM_TIPS.slice(0, months).map((p, i) => (
        <Bloom key={`m${i}`} kit={kit} pos={p} isNew={love.isMonthDay && i === months - 1} />
      ))}
      {CROWN.slice(0, years).map((p, i) => (
        <Bloom key={`y${i}`} kit={kit} pos={p} gold isNew={love.isYearDay && i === years - 1} />
      ))}
      <mesh
        geometry={kit.ball}
        material={kit.hidden}
        position={[0, 0.85, 0]}
        scale={[0.95, 1.05, 0.8]}
        onClick={onClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      />
    </group>
  );
}
