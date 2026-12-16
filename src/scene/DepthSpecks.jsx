import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { world } from '../sim/world';

// A few big, soft, out-of-focus specks drifting right in front of the lens, like motes in real water
// close to a camera. They sit between you and the reef, which gives the whole picture depth.
const COUNT = 34;

const vertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uScale;
  varying float vA;
  void main() {
    vec3 p = position;
    // Slow lazy drift: up a little, sideways with the current, wrapping round a box before the camera.
    p.x += sin(uTime * 0.05 + aSeed * 30.0) * 0.6 + uTime * 0.03;
    p.y += uTime * (0.015 + 0.02 * aSeed);
    p.x = mod(p.x + 6.0, 12.0) - 6.0;
    p.y = mod(p.y + 3.5, 7.0) - 3.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    // Very close specks are larger and blurrier; fade those right at the lens so none pop.
    vA = smoothstep(0.9, 2.0, dist) * (1.0 - smoothstep(5.0, 7.0, dist)) * (0.4 + 0.6 * aSeed);
    gl_PointSize = (0.1 + 0.16 * aSeed) * uScale / dist;
    gl_Position = projectionMatrix * mv;
  }
`;
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    // a bokeh disc: soft body with a slightly brighter rim
    float disc = smoothstep(1.0, 0.75, d);
    float rim = smoothstep(0.55, 0.85, d) * disc;
    float a = (disc * 0.32 + rim * 0.22) * vA * uStrength;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

export default function DepthSpecks() {
  const { size } = useThree();
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = Math.random() * 12 - 6;
      pos[i * 3 + 1] = Math.random() * 7 - 3.5;
      pos[i * 3 + 2] = 5.5 + Math.random() * 4.2; // between the pets and the camera (which sits near z 11)
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 5), 20);
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 800 },
        uColor: { value: new THREE.Color('#dff4ff') },
        uStrength: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      fog: false,
    });
    return { geometry: g, material: m };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const u = material.uniforms;
    u.uTime.value = world.time;
    u.uScale.value = size.height * 1.1;
    // Sunlit motes by day, faint silver at night.
    u.uStrength.value = 0.35 + world.light * 0.65;
  });

  return <points geometry={geometry} material={material} renderOrder={5} frustumCulled={false} />;
}
