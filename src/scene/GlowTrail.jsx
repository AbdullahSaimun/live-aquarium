import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';

// Bioluminescent plankton: at night a finger moving through the water leaves a trail of tiny
// blue-green sparks that drift with the current and fade, and fish darting by leave a faint glint.
const COUNT = 420;
const LIFE = 2.2;

const vertex = /* glsl */ `
  attribute float aLife;
  attribute float aSeed;
  uniform float uScale;
  uniform float uTime;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // Each spark twinkles, brightest just after it is born.
    float tw = 0.65 + 0.35 * sin(uTime * 14.0 + aSeed * 40.0);
    vA = aLife * aLife * tw;
    gl_PointSize = (0.09 + 0.07 * aSeed) * uScale / -mv.z * (0.6 + 0.4 * aLife);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 1.8) * vA;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor + (1.0 - d) * 0.35, a);
  }
`;

export default function GlowTrail() {
  const points = useRef();
  const pool = useMemo(
    () => ({
      pos: new Float32Array(COUNT * 3),
      vel: new Float32Array(COUNT * 3),
      life: new Float32Array(COUNT),
      seed: Float32Array.from({ length: COUNT }, () => Math.random()),
      next: 0,
      last: new THREE.Vector3(0, -50, 0),
      lastTime: -1,
      fishTick: 0,
    }),
    [],
  );
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pool.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLife', new THREE.BufferAttribute(pool.life, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSeed', new THREE.BufferAttribute(pool.seed, 1));
    return g;
  }, [pool]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uScale: { value: 800 }, uTime: { value: 0 }, uColor: { value: new THREE.Color('#5ff5e2') } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );

  const emit = (x, y, z, spread, vx = 0, vy = 0) => {
    const i = pool.next;
    pool.next = (pool.next + 1) % COUNT;
    pool.pos[i * 3] = x + (Math.random() - 0.5) * spread;
    pool.pos[i * 3 + 1] = y + (Math.random() - 0.5) * spread;
    pool.pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
    pool.vel[i * 3] = vx + (Math.random() - 0.5) * 0.12;
    pool.vel[i * 3 + 1] = vy + 0.04 + Math.random() * 0.08;
    pool.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
    pool.life[i] = 0.75 + Math.random() * 0.25;
  };

  useFrame(({ size, gl }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const dark = 1 - world.light;
    mat.uniforms.uTime.value = world.time;
    mat.uniforms.uScale.value = size.height * gl.getPixelRatio() * 0.9;

    if (dark > 0.45) {
      // Sparks along the finger's path, more the faster it moves.
      const f = world.finger;
      if (f.time !== pool.lastTime && world.time - f.time < 0.1) {
        if (pool.lastTime > 0 && world.time - pool.lastTime < 0.25) {
          const dist = pool.last.distanceTo(f.pos);
          const n = Math.min(world.detail === 'low' ? 6 : 14, Math.ceil(dist / (world.detail === 'low' ? 0.1 : 0.05)));
          for (let s = 0; s < n; s++) {
            const k = (s + Math.random()) / n;
            emit(
              THREE.MathUtils.lerp(pool.last.x, f.pos.x, k),
              THREE.MathUtils.lerp(pool.last.y, f.pos.y, k),
              THREE.MathUtils.lerp(pool.last.z, f.pos.z, k),
              0.12,
            );
          }
        }
        pool.last.copy(f.pos);
        pool.lastTime = f.time;
      }
      // Fish darting quickly stir up a few sparks behind them.
      pool.fishTick -= dt;
      if (pool.fishTick <= 0) {
        pool.fishTick = 0.08;
        for (const rt of world.runtime.values()) {
          const sp = rt.vel.length();
          if (sp > 1.1 && Math.random() < (world.detail === 'low' ? 0.2 : 0.6)) emit(rt.pos.x - rt.vel.x * 0.25, rt.pos.y, rt.pos.z - rt.vel.z * 0.25, 0.18, -rt.vel.x * 0.1);
        }
      }
    }

    // Drift with the current, rise a touch, slow down and fade.
    const cur = world.current;
    let alive = false;
    for (let i = 0; i < COUNT; i++) {
      if (pool.life[i] <= 0) continue;
      alive = true;
      pool.life[i] = Math.max(0, pool.life[i] - dt / LIFE);
      const drag = Math.exp(-dt * 1.5);
      pool.vel[i * 3] = pool.vel[i * 3] * drag + cur.x * dt;
      pool.vel[i * 3 + 1] *= drag;
      pool.vel[i * 3 + 2] *= drag;
      pool.pos[i * 3] += pool.vel[i * 3] * dt;
      pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt;
      pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt;
    }
    points.current.visible = alive;
    if (alive) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    }
  });

  return <points ref={points} geometry={geo} material={mat} frustumCulled={false} renderOrder={4} />;
}
