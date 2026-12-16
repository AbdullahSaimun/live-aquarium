import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';
import { sandY } from './reefLayout';
import { part, SPHERE } from './WildFish';

// How long one peek lasts: rise, look around, sink back.
const RISE = 0.45;
const STAY = 2.6;
const SINK = 0.35;

// A yellow watchman goby standing up out of its burrow: sunny body with blue freckles, eyes on top.
function gobyGeometry() {
  const pieces = [
    part(SPHERE, '#ffcf3f', [0.07, 0.2, 0.06], undefined, [0, 0.12, 0]),
    part(SPHERE, '#ffe07a', [0.055, 0.12, 0.05], undefined, [0, 0.1, 0.012]),
    // orange freckles and a soft blue stripe
    part(SPHERE, '#5ab4f0', [0.016, 0.016, 0.01], undefined, [0.03, 0.17, 0.05]),
    part(SPHERE, '#5ab4f0', [0.014, 0.014, 0.01], undefined, [-0.035, 0.11, 0.045]),
    part(SPHERE, '#5ab4f0', [0.012, 0.012, 0.01], undefined, [0.028, 0.06, 0.05]),
    part(SPHERE, '#f5a623', [0.072, 0.012, 0.062], undefined, [0, 0.22, 0]),
    // a little dorsal fin behind the head
    part(SPHERE, '#ffc23a', [0.008, 0.06, 0.04], undefined, [0, 0.25, -0.03]),
    // the eyes sit high on the head, looking out over the sand
    part(SPHERE, '#ffffff', [0.03, 0.03, 0.03], undefined, [0.03, 0.3, 0.02]),
    part(SPHERE, '#ffffff', [0.03, 0.03, 0.03], undefined, [-0.03, 0.3, 0.02]),
    part(SPHERE, '#1d1a26', [0.017, 0.017, 0.012], undefined, [0.034, 0.305, 0.045]),
    part(SPHERE, '#1d1a26', [0.017, 0.017, 0.012], undefined, [-0.034, 0.305, 0.045]),
  ];
  const g = mergeGeometries(pieces);
  pieces.forEach((p) => p.dispose());
  g.scale(1.5, 1.5, 1.5);
  return g;
}

// Tap the sand and, now and then, a goby pokes its head out of a burrow right there, glances
// left and right, then ducks back down. Tap it while it's up and it pops straight back in.
export default function Goby() {
  const root = useRef();
  const fish = useRef();
  const hole = useRef();
  const kit = useMemo(
    () => ({
      geo: gobyGeometry(),
      mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
      holeGeo: new THREE.CircleGeometry(0.15, 18).rotateX(-Math.PI / 2),
      holeMat: new THREE.MeshBasicMaterial({ color: '#3a2c1e', transparent: true, opacity: 0, depthWrite: false }),
    }),
    [],
  );
  useEffect(
    () => () => {
      kit.geo.dispose();
      kit.mat.dispose();
      kit.holeGeo.dispose();
      kit.holeMat.dispose();
    },
    [kit],
  );

  useFrame(({ camera }) => {
    const p = world.sandPeek;
    const age = world.time - p.time;
    const total = RISE + STAY + SINK;
    const g = root.current;
    g.visible = age >= 0 && age < total + 0.6;
    if (!g.visible) return;
    g.position.set(p.x, sandY(p.x, p.z), p.z);
    // Height out of the burrow: a quick rise with a little overshoot, a steady look, a fast duck.
    let up;
    if (age < RISE) {
      const k = age / RISE;
      up = 1 + 0.15 * Math.sin(k * Math.PI) - (1 - k) ** 3;
    } else if (age < RISE + STAY) up = 1 + Math.sin((age - RISE) * 3) * 0.02;
    else up = Math.max(0, 1 - (age - RISE - STAY) / SINK);
    fish.current.position.y = -0.55 * (1 - up);
    fish.current.scale.setScalar(Math.max(0.001, up > 0 ? 1 : 0));
    // Face the viewer, glancing left, right, then up at you.
    const toCam = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    const look = age < RISE + 0.5 ? 0 : age < RISE + 1.3 ? 0.7 : age < RISE + 2.1 ? -0.7 : 0;
    fish.current.rotation.y += (toCam + look - fish.current.rotation.y) * 0.12;
    fish.current.rotation.z = Math.sin(world.time * 4) * 0.03;
    kit.holeMat.opacity = 0.55 * Math.min(1, age * 4) * Math.min(1, (total + 0.6 - age) * 2);
    hole.current.position.y = 0.012;
  });

  const duck = (e) => {
    e.stopPropagation();
    const p = world.sandPeek;
    const age = world.time - p.time;
    // Already up: skip straight to the duck-down.
    if (age > RISE * 0.5 && age < RISE + STAY) p.time = world.time - RISE - STAY;
  };

  return (
    <group ref={root} visible={false}>
      <mesh ref={hole} geometry={kit.holeGeo} material={kit.holeMat} renderOrder={1} />
      <mesh ref={fish} geometry={kit.geo} material={kit.mat} onClick={duck} />
    </group>
  );
}
