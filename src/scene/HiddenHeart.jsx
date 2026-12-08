import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import { world, queueEffect } from '../sim/world';
import { openHeartNote, sfx, useStore } from '../state/store';
import { seeded, sandY } from './reefLayout';
import { glowTexture } from './NightLife';
import { heartFoundToday, todayKey } from '../data/heartNotes';

const FLOOR = world.floorY;
const HINT_AFTER = 180;

// Where the heart may hide: [x, height above the sand, z, how much it tilts]. Tucked beside corals,
// rocks, the chest, the clam and the seagrass, some half buried in the sand. Spread across the tank
// so a phone screen still sees most of them.
const SPOTS = [
  [-1.25, 0.28, -2.15, 0.3], // beside the brain coral
  [0.95, 0.32, -3.0, -0.2], // behind the bubble coral
  [2.55, 0.24, -2.2, 0.4], // among the finger coral
  [3.55, 0.22, -0.85, -0.3], // by the tube corals
  [-3.0, 0.2, -0.45, 0.2], // at the anemone's foot
  [-1.9, 0.12, -1.35, -0.4], // near the giant clam
  [1.6, 0.04, 1.05, 0.9], // half buried in the sand
  [-0.9, 0.05, 1.3, -0.8], // half buried, closer to the glass
  [-5.6, 0.3, -2.6, 0.2], // in the pink branching coral
  [5.2, 0.35, -2.4, -0.2], // in the orange coral
  [-6.9, 0.22, -0.3, 0.3], // by the tube corals on the left
  [6.0, 0.25, 0.75, -0.3], // beside the anemone on the right
];

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.35, -0.6, -0.1, -0.55, 0.22);
  s.bezierCurveTo(-0.5, 0.55, -0.1, 0.6, 0, 0.3);
  s.bezierCurveTo(0.1, 0.6, 0.5, 0.55, 0.55, 0.22);
  s.bezierCurveTo(0.6, -0.1, 0.15, -0.35, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 16 });
  g.center();
  return g;
}

// The day's hidden love heart: a little glowing heart tucked somewhere in the reef. A faint sparkle
// helps after a few minutes; tapping it opens a note from Saimun (behind the secret word).
export default function HiddenHeart() {
  const kit = useMemo(
    () => ({
      geo: heartGeometry(),
      mat: new THREE.MeshStandardMaterial({ color: '#ff7fb0', emissive: '#ff3d8f', emissiveIntensity: 0.4, roughness: 0.25, metalness: 0.15 }),
      glow: new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffc4dc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
      hit: new THREE.SphereGeometry(0.38, 10, 8),
      hidden: new THREE.MeshBasicMaterial({ visible: false }),
    }),
    [],
  );
  useEffect(
    () => () => {
      kit.glow.map.dispose();
      Object.values(kit).forEach((x) => x.dispose());
    },
    [kit],
  );
  const day = todayKey();
  const version = useStore((s) => s.heartVersion || 0); // bumps when the heart is found
  const [found, setFound] = useState(heartFoundToday);
  useEffect(() => setFound(heartFoundToday()), [day, version]);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !found);
  const root = useRef();
  const hint = useRef();
  const started = useRef(null);

  // Today's spot: the first spot in a date-seeded order that this screen can see.
  const order = useMemo(() => {
    const d = new Date();
    const rnd = seeded(d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate() + 333);
    const idx = SPOTS.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  }, [day]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(() => {
    if (found) {
      root.current.visible = false;
      hint.current.visible = false;
      return;
    }
    const b = world.bounds;
    const i = order.find((k) => Math.abs(SPOTS[k][0]) < b.maxX + 0.6) ?? order[0];
    const [x, h, z, tilt] = SPOTS[i];
    const t = world.time;
    root.current.visible = true;
    root.current.position.set(x, sandY(x, z) + h + Math.sin(t * 1.4) * 0.02, z);
    root.current.rotation.set(0.15, tilt + Math.sin(t * 0.8) * 0.25, Math.sin(t * 1.1) * 0.08);
    const beat = Math.max(0, Math.sin(t * 3.2)) ** 4; // a soft heartbeat
    root.current.scale.setScalar(0.24 * (1 + beat * 0.12));
    kit.mat.emissiveIntensity = 0.3 + beat * 0.5 + (1 - world.light) * 0.4;
    if (started.current === null) started.current = t;
    const show = t - started.current > HINT_AFTER;
    hint.current.visible = show;
    if (show) {
      hint.current.position.set(x, sandY(x, z) + h + 0.25 + ((t * 0.3) % 0.4), z + 0.1);
      kit.glow.opacity = 0.25 + Math.max(0, Math.sin(t * 2.5)) * 0.45;
    }
  });

  const onClick = (e) => {
    e.stopPropagation();
    if (found) return;
    sfx('chime');
    queueEffect('hearts', root.current.position.clone().setY(root.current.position.y + 0.3), 6);
    openHeartNote();
  };

  return (
    <>
      <group ref={root} visible={false}>
        <mesh geometry={kit.geo} material={kit.mat} />
        <mesh
          geometry={kit.hit}
          material={kit.hidden}
          scale={4}
          onClick={onClick}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
        />
      </group>
      <sprite ref={hint} material={kit.glow} scale={0.45} visible={false} />
    </>
  );
}
