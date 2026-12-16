import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import { world, queueEffect } from '../sim/world';
import { useStore, openKeepsake, sfx } from '../state/store';
import { bottleReadThisWeek } from '../data/keepsakes';
import { sandY } from './reefLayout';

// Where the bottle comes to rest: on the open sand in front, where every screen can see it.
const REST = new THREE.Vector3(0.9, 0, 1.75);
const SINK_TIME = 7; // seconds from the surface down to the sand
const DELAY = 5; // after the tank opens (and the dive-in) before it appears
const SIZE = 1.8; // big enough to spot as a bottle on every screen

// A glass bottle with a rolled-up note inside, made from one lathe profile.
function bottleGeometry() {
  const pts = [
    [0, 0],
    [0.13, 0],
    [0.15, 0.03],
    [0.15, 0.36],
    [0.13, 0.42],
    [0.06, 0.5],
    [0.05, 0.6],
    [0.058, 0.62],
    [0.055, 0.64],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 24);
  g.translate(0, -0.3, 0);
  return g;
}

// The week's message in a bottle: it drifts down from the surface, settles on the sand and twinkles
// now and then. Tapping it opens the note (after the secret word); once read it is gone until next week.
export default function Bottle() {
  const version = useStore((s) => s.keepsakeVersion);
  const [here, setHere] = useState(() => !bottleReadThisWeek());
  useEffect(() => setHere(!bottleReadThisWeek()), [version]);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && here);

  const kit = useMemo(
    () => ({
      glass: bottleGeometry(),
      paper: new THREE.CylinderGeometry(0.05, 0.05, 0.34, 14),
      band: new THREE.TorusGeometry(0.052, 0.012, 6, 16),
      cork: new THREE.CylinderGeometry(0.045, 0.04, 0.08, 12),
      hit: new THREE.SphereGeometry(0.5, 8, 6),
      glassMat: new THREE.MeshStandardMaterial({ color: '#a9e8d8', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, emissive: '#3aa58f', emissiveIntensity: 0.12 }),
      paperMat: new THREE.MeshStandardMaterial({ color: '#f7e8c8', roughness: 0.8, emissive: '#ffe9c0', emissiveIntensity: 0.15 }),
      bandMat: new THREE.MeshStandardMaterial({ color: '#e0577f', roughness: 0.5 }),
      corkMat: new THREE.MeshStandardMaterial({ color: '#a8774a', roughness: 0.9 }),
      hidden: new THREE.MeshBasicMaterial({ visible: false }),
    }),
    [],
  );
  useEffect(() => () => Object.values(kit).forEach((x) => x.dispose()), [kit]);

  const root = useRef();
  const s = useRef({ born: -1, glint: 3 });

  useFrame((_, rawDt) => {
    const g = root.current;
    if (!here) {
      g.visible = false;
      return;
    }
    const dt = Math.min(rawDt, 0.1);
    const c = s.current;
    if (c.born < 0) c.born = world.time + DELAY;
    const age = world.time - c.born;
    g.visible = age > 0;
    if (!g.visible) return;
    const t = world.time;
    const floor = sandY(REST.x, REST.z) + 0.12 * SIZE;
    if (age < SINK_TIME) {
      // Sinking: tumbling slowly, swaying side to side, slowing as it nears the sand.
      const k = age / SINK_TIME;
      const ease = 1 - (1 - k) ** 2;
      g.position.set(REST.x + Math.sin(age * 0.9) * 0.5 * (1 - k), THREE.MathUtils.lerp(3.4, floor, ease), REST.z);
      g.rotation.set(0.3 * Math.sin(age * 0.7), age * 0.25, THREE.MathUtils.lerp(0.4, 1.35, ease) + Math.sin(age * 1.3) * 0.25 * (1 - k));
    } else {
      // Resting on its side in the sand, rocking a little in the current.
      g.position.set(REST.x, floor, REST.z);
      g.rotation.set(0.05, SINK_TIME * 0.25, 1.35 + Math.sin(t * 0.8) * 0.03);
      c.glint -= dt;
      if (c.glint <= 0) {
        c.glint = 3.5 + Math.random() * 3;
        queueEffect('sparkles', g.position.clone().setY(floor + 0.25), 3);
      }
    }
    kit.glassMat.emissiveIntensity = 0.12 + (1 - world.light) * 0.35 + (hovered ? 0.2 : 0);
  });

  const onClick = (e) => {
    e.stopPropagation();
    if (world.time - s.current.born < SINK_TIME * 0.6) return; // let it land first
    sfx('chime');
    openKeepsake('bottle');
  };

  return (
    <group ref={root} visible={false} scale={SIZE}>
      <mesh geometry={kit.paper} material={kit.paperMat} position={[0, -0.08, 0]} />
      <mesh geometry={kit.band} material={kit.bandMat} position={[0, -0.08, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={kit.cork} material={kit.corkMat} position={[0, 0.35, 0]} />
      <mesh geometry={kit.glass} material={kit.glassMat} renderOrder={2} />
      <mesh
        geometry={kit.hit}
        material={kit.hidden}
        onClick={onClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      />
    </group>
  );
}
