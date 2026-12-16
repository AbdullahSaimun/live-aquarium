import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';

// Small, quiet answers to a touch: a ring of light spreading through the water where you tap,
// and a soft puff of sand that drifts down where you touch the seabed.
const RINGS = 6;
const RING_LIFE = 1.3;
const GRAINS = 48;
const GRAIN_LIFE = 1.8;

const dummy = new THREE.Object3D();

export default function TouchRipples() {
  const ringMesh = useRef();
  const grainMesh = useRef();
  const ringGeo = useMemo(() => new THREE.RingGeometry(0.86, 1, 40), []);
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
    [],
  );
  const grainGeo = useMemo(() => new THREE.IcosahedronGeometry(0.035, 0), []);
  const grainMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e9d3a8', roughness: 1, transparent: true, opacity: 0.9 }), []);
  const rings = useMemo(() => Array.from({ length: RINGS }, () => ({ life: 0, pos: new THREE.Vector3(), delay: 0 })), []);
  const grains = useMemo(() => Array.from({ length: GRAINS }, () => ({ life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() })), []);
  useEffect(
    () => () => {
      ringGeo.dispose();
      ringMat.dispose();
      grainGeo.dispose();
      grainMat.dispose();
    },
    [ringGeo, ringMat, grainGeo, grainMat],
  );

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    // Each touch sends out two rings, the second a moment later, like a drop in still water.
    const rq = world.effects.ripples;
    while (rq.length) {
      const fx = rq.shift();
      for (let k = 0; k < 2; k++) {
        const r = rings.find((q) => q.life <= 0);
        if (!r) break;
        r.life = RING_LIFE;
        r.delay = k * 0.18;
        r.pos.copy(fx.pos);
      }
    }
    const sq = world.effects.sand;
    while (sq.length) {
      const fx = sq.shift();
      for (let i = 0; i < fx.count; i++) {
        const g = grains.find((q) => q.life <= 0);
        if (!g) break;
        g.life = GRAIN_LIFE * (0.7 + Math.random() * 0.3);
        g.pos.copy(fx.pos);
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random() * 0.7;
        g.vel.set(Math.cos(a) * sp, 0.6 + Math.random() * 0.9, Math.sin(a) * sp * 0.6);
      }
    }

    const rm = ringMesh.current;
    let anyRing = 0;
    rings.forEach((r, i) => {
      if (r.life > 0) {
        if (r.delay > 0) r.delay -= dt;
        else r.life -= dt;
        const k = 1 - Math.max(0, r.life) / RING_LIFE;
        dummy.position.copy(r.pos);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(r.delay > 0 ? 0.001 : 0.08 + k * 0.75);
        anyRing = Math.max(anyRing, 1 - k);
      } else dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      rm.setMatrixAt(i, dummy.matrix);
    });
    rm.instanceMatrix.needsUpdate = true;
    ringMat.opacity = 0.45 * anyRing;

    const gm = grainMesh.current;
    grains.forEach((g, i) => {
      if (g.life > 0) {
        g.life -= dt;
        // Rise in a little cloud, slow down in the water, then settle back to the sand.
        g.vel.multiplyScalar(Math.exp(-dt * 2.2));
        g.vel.y -= dt * 0.9;
        g.vel.addScaledVector(world.current, dt * 2);
        g.pos.addScaledVector(g.vel, dt);
        dummy.position.copy(g.pos);
        dummy.quaternion.identity();
        dummy.scale.setScalar(Math.min(1, g.life * 2));
      } else dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      gm.setMatrixAt(i, dummy.matrix);
    });
    gm.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={ringMesh} args={[ringGeo, ringMat, RINGS]} frustumCulled={false} renderOrder={5} />
      <instancedMesh ref={grainMesh} args={[grainGeo, grainMat, GRAINS]} frustumCulled={false} />
    </>
  );
}
