import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';
import { sandY, tmpObj } from './reefLayout';

const COLORS = ['#ff7fb0', '#ffd6e6', '#ffffff', '#ffc08a', '#ff5c9a'].map((c) => new THREE.Color(c));
const rand = (a, b) => a + Math.random() * (b - a);
const push = new THREE.Vector3();

// A lily petal: long, pointed and gently curved (cupped), as one small shape.
function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.09, 0.05, 0.08, 0.22, 0, 0.32);
  s.bezierCurveTo(-0.08, 0.22, -0.09, 0.05, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, x * x * 3 + Math.sin(y * 9) * 0.01); // cup the petal and give it a soft wave
  }
  g.translate(0, -0.16, 0);
  g.computeVertexNormals();
  return g;
}

// Lily petals drifting down through the water now and then, fluttering and sliding with the current,
// then resting on the sand for a while before fading away. Part of the lily theme.
export default function LilyPetals({ detail }) {
  const max = detail === 'low' ? 8 : 18;
  const geo = useMemo(petalGeometry, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide, transparent: true }), []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const mesh = useRef();
  const petals = useMemo(
    () =>
      Array.from({ length: max }, () => ({
        on: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        rot: new THREE.Euler(),
        phase: 0,
        rest: 0,
        size: 1,
      })),
    [max],
  );
  const next = useRef(2);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const m = mesh.current;
    const b = world.bounds;
    // Every few seconds, a few petals drop in from the surface.
    next.current -= dt;
    if (next.current <= 0) {
      next.current = rand(6, 12);
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const i = petals.findIndex((q) => !q.on);
        if (i < 0) break;
        const p = petals[i];
        p.on = true;
        p.pos.set(rand(b.minX, b.maxX), world.surfaceY - 0.3, rand(-3.5, 1.5));
        p.vel.set(rand(-0.1, 0.1), -rand(0.18, 0.3), 0);
        p.spin.set(rand(-1.5, 1.5), rand(-2, 2), rand(-1.5, 1.5));
        p.rot.set(rand(0, 6), rand(0, 6), rand(0, 6));
        p.phase = rand(0, 6);
        p.rest = 0;
        p.size = rand(0.8, 1.25);
        m.setColorAt(i, COLORS[Math.floor(Math.random() * COLORS.length)]);
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    const t = world.time;
    petals.forEach((p, i) => {
      let scale = 0.0001;
      if (p.on) {
        const floor = sandY(p.pos.x, p.pos.z) + 0.03;
        if (p.rest > 0) {
          // Resting on the sand, then fading (shrinking) away after a minute.
          p.rest += dt;
          scale = p.size * Math.max(0, Math.min(1, (70 - p.rest) / 6));
          if (p.rest > 70) p.on = false;
        } else {
          // Flutter: sway side to side and tumble slowly, carried by the current.
          p.pos.x += (p.vel.x + world.current.x * 0.7 + Math.sin(t * 1.6 + p.phase) * 0.18) * dt;
          p.pos.y += (p.vel.y + Math.sin(t * 2.2 + p.phase) * 0.06) * dt;
          p.pos.z += Math.cos(t * 1.3 + p.phase) * 0.06 * dt;
          p.rot.x += p.spin.x * dt;
          p.rot.y += p.spin.y * dt;
          p.rot.z += p.spin.z * dt;
          // Fish swimming past push the petal gently aside.
          for (const rt of world.runtime.values()) {
            push.subVectors(p.pos, rt.pos);
            const d = push.length();
            if (d < 0.7 && d > 1e-3) p.pos.addScaledVector(push, ((0.7 - d) / d) * dt * 1.5);
          }
          if (p.pos.y <= floor) {
            p.pos.y = floor;
            p.rot.set(-Math.PI / 2 + rand(-0.2, 0.2), p.rot.y, rand(-0.3, 0.3));
            p.rest = 0.01;
          }
          if (Math.abs(p.pos.x) > 14) p.on = false;
          scale = p.size;
        }
      }
      tmpObj.position.copy(p.pos);
      tmpObj.rotation.copy(p.rot);
      tmpObj.scale.setScalar(scale);
      tmpObj.updateMatrix();
      m.setMatrixAt(i, tmpObj.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, max]} frustumCulled={false} />;
}
