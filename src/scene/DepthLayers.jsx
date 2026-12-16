import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';
import { seeded } from './reefLayout';

// Distant reef silhouettes behind the tank, so the water has real depth: a far ridge almost lost
// in the blue, and a nearer one a little darker. Built once as flat shapes; their
// colours sit just darker than the water behind, following the time of day.
const LAYERS = [
  // z, colour by day, at sunset, by night, height, seed
  { z: -15, day: '#1f6491', dusk: '#4d4f80', night: '#0b2142', h: 3.4, seed: 11 },
  { z: -10.5, day: '#184f78', dusk: '#3b3a68', night: '#071731', h: 2.2, seed: 23 },
];

// An uneven skyline: rolling reef mounds from layered waves, with a few taller rounded coral
// heads breaking the line.
function ridge({ h, seed }) {
  const rnd = seeded(seed);
  const p1 = rnd() * 9;
  const p2 = rnd() * 9;
  const spires = Array.from({ length: 9 }, () => [-30 + rnd() * 60, 0.6 + rnd() * 1.1, 0.6 + rnd() * 1.4]);
  const s = new THREE.Shape();
  const left = -34;
  const right = 34;
  const base = world.floorY - 2;
  s.moveTo(left, base);
  for (let x = left; x <= right; x += 0.3) {
    let y = 0.45 + 0.3 * Math.sin(x * 0.21 + p1) + 0.18 * Math.sin(x * 0.57 + p2) + 0.08 * Math.sin(x * 1.7 + p1 * 2);
    for (const [sx, w, tall] of spires) {
      const d = Math.abs(x - sx) / w;
      if (d < 1) y += (0.5 + 0.5 * Math.cos(d * Math.PI)) * tall * 0.28; // a soft, rounded coral head
    }
    s.lineTo(x, world.floorY + h * Math.max(0.08, y));
  }
  s.lineTo(right, base);
  s.lineTo(left, base);
  return new THREE.ShapeGeometry(s, 1);
}

const tmp = new THREE.Color();

export default function DepthLayers() {
  const items = useMemo(
    () =>
      LAYERS.map((l) => ({
        ...l,
        geo: ridge(l),
        mat: new THREE.MeshBasicMaterial({ color: l.day, fog: false }),
        dayC: new THREE.Color(l.day),
        duskC: new THREE.Color(l.dusk),
        nightC: new THREE.Color(l.night),
      })),
    [],
  );
  useEffect(
    () => () =>
      items.forEach((i) => {
        i.geo.dispose();
        i.mat.dispose();
      }),
    [items],
  );
  useFrame(() => {
    for (const i of items) i.mat.color.copy(tmp.copy(i.nightC).lerp(i.dayC, world.light).lerp(i.duskC, world.dusk));
  });
  return items.map((i) => <mesh key={i.z} geometry={i.geo} material={i.mat} position={[0, 0, i.z]} renderOrder={-2} />);
}
