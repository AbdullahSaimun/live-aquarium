import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../sim/world';
import { sandY, tmpObj } from './reefLayout';

// Writing in the sand: drag a finger across the seabed and a soft groove follows it, like writing
// on a beach. The current smooths it away again over about a minute, and curious fish come to look.
const COUNT = 900;
const STEP = 0.045; // distance between dabs along a stroke
const FADE_START = 45;
const FADE_END = 70;

const vertex = /* glsl */ `
  attribute float aBirth;
  uniform float uTime;
  varying vec2 vUv;
  varying float vA;
  void main() {
    vUv = uv;
    float age = uTime - aBirth;
    vA = smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(${FADE_START.toFixed(1)}, ${FADE_END.toFixed(1)}, age));
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform float uLight;
  varying vec2 vUv;
  varying float vA;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    if (d > 1.0 || vA < 0.01) discard;
    // A shaded groove: darker in the middle, a faint bright lip at the edge where the sand piles up.
    float groove = 1.0 - smoothstep(0.0, 0.75, d);
    float lip = smoothstep(0.55, 0.85, d) * (1.0 - smoothstep(0.85, 1.0, d));
    vec3 col = mix(vec3(0.36, 0.25, 0.13), vec3(1.0, 0.96, 0.86), lip);
    float a = (groove * 0.62 + lip * 0.4) * vA * (0.6 + 0.4 * uLight);
    gl_FragColor = vec4(col, a);
  }
`;

// Strokes come from the sand mesh in Seabed.jsx.
const pen = { down: false, last: new THREE.Vector3(), queue: [] };
export const sandPen = {
  start(p) {
    pen.down = true;
    pen.last.copy(p);
    pen.queue.push(p.clone());
  },
  move(p) {
    if (!pen.down) return;
    const d = pen.last.distanceTo(p);
    if (d < STEP) return;
    const n = Math.min(40, Math.floor(d / STEP));
    for (let i = 1; i <= n; i++) pen.queue.push(pen.last.clone().lerp(p, i / n));
    pen.last.copy(p);
    // Fish notice fresh lines in the sand and come over to inspect.
    world.sandArt.x = p.x;
    world.sandArt.z = p.z;
    world.sandArt.time = world.time;
  },
  end() {
    pen.down = false;
  },
  get down() {
    return pen.down;
  },
};

export default function SandWriting() {
  const mesh = useRef();
  const kit = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.3, 0.3);
    geo.rotateX(-Math.PI / 2);
    const birth = new THREE.InstancedBufferAttribute(new Float32Array(COUNT).fill(-1000), 1);
    birth.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aBirth', birth);
    const mat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTime: { value: 0 }, uLight: { value: 1 } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    return { geo, mat, birth, next: 0 };
  }, []);
  useEffect(
    () => () => {
      kit.geo.dispose();
      kit.mat.dispose();
    },
    [kit],
  );
  useEffect(() => {
    const m = mesh.current;
    tmpObj.position.set(0, -50, 0);
    tmpObj.rotation.set(0, 0, 0);
    tmpObj.scale.setScalar(1);
    tmpObj.updateMatrix();
    for (let i = 0; i < COUNT; i++) m.setMatrixAt(i, tmpObj.matrix);
    m.instanceMatrix.needsUpdate = true;
    // Let go anywhere (even off the sand) and the stroke ends.
    const up = () => sandPen.end();
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  useFrame(() => {
    kit.mat.uniforms.uTime.value = world.time;
    kit.mat.uniforms.uLight.value = world.light;
    if (!pen.queue.length) return;
    const m = mesh.current;
    while (pen.queue.length) {
      const p = pen.queue.shift();
      const i = kit.next;
      kit.next = (kit.next + 1) % COUNT;
      tmpObj.position.set(p.x, sandY(p.x, p.z) + 0.012, p.z);
      tmpObj.rotation.set(0, Math.random() * 6.28, 0);
      tmpObj.scale.setScalar(0.9 + Math.random() * 0.2);
      tmpObj.updateMatrix();
      m.setMatrixAt(i, tmpObj.matrix);
      kit.birth.array[i] = world.time;
    }
    m.instanceMatrix.needsUpdate = true;
    kit.birth.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[kit.geo, kit.mat, COUNT]} frustumCulled={false} renderOrder={1} />;
}
