import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { world } from "../sim/world";

// A soft glow: a camera-facing disc that fades from warm white in the middle to nothing.
const glowFragment = /* glsl */ `
  uniform float uGlow;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 2.2) * uGlow;
    gl_FragColor = vec4(vec3(1.0, 0.78, 0.48), a); // additive: the colour is weighted by a once
  }
`;
const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The night lantern: a little paper lantern hanging in the water on a kelp thread, glowing warm.
// The fish come to swim round it (fishBrain). It fades in when lit and out at daylight.
export default function Lantern() {
  const group = useRef();
  const glowMesh = useRef();
  const light = useRef();
  const kit = useMemo(() => {
    const body = new THREE.SphereGeometry(0.22, 20, 14);
    body.scale(1, 1.15, 1);
    const cap = new THREE.CylinderGeometry(0.09, 0.11, 0.06, 14);
    const thread = new THREE.CylinderGeometry(0.004, 0.004, 4, 4);
    thread.translate(0, 2.2, 0);
    const disc = new THREE.PlaneGeometry(3.2, 3.2);
    return {
      body,
      cap,
      thread,
      disc,
      paper: new THREE.MeshStandardMaterial({
        color: "#ffb36b",
        emissive: "#ff9a3c",
        emissiveIntensity: 0,
        roughness: 0.6,
        transparent: true,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: "#c9973f",
        metalness: 0.6,
        roughness: 0.35,
        transparent: true,
      }),
      line: new THREE.MeshBasicMaterial({
        color: "#9ec9c2",
        transparent: true,
        opacity: 0,
      }),
      glow: new THREE.ShaderMaterial({
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
        uniforms: { uGlow: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    };
  }, []);
  useEffect(
    () => () =>
      Object.values(kit).forEach((v) => {
        v.dispose?.();
      }),
    [kit],
  );

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const l = world.lantern;
    if (l.on && world.light > 0.7) l.on = false; // morning: the lantern goes out by itself
    const want = l.on ? 1 : 0;
    l.glow += (want - l.glow) * (1 - Math.exp(-dt * (l.on ? 1.2 : 2)));
    const g = group.current;
    g.visible = l.glow > 0.01;
    if (!g.visible) {
      light.current.intensity = 0;
      return;
    }
    const t = world.time;
    // A slow bob and sway on its thread; the flame flickers just a little.
    g.position.set(
      l.pos.x + Math.sin(t * 0.4) * 0.08,
      l.pos.y + Math.sin(t * 0.7) * 0.06,
      l.pos.z,
    );
    g.rotation.z = Math.sin(t * 0.5) * 0.06;
    const flicker = 1 + Math.sin(t * 9.1) * 0.04 + Math.sin(t * 13.7) * 0.03;
    kit.paper.emissiveIntensity = 1.6 * l.glow * flicker;
    kit.paper.opacity = kit.gold.opacity = Math.min(1, l.glow * 1.5);
    kit.line.opacity = 0.35 * l.glow;
    kit.glow.uniforms.uGlow.value = 0.8 * l.glow * flicker;
    glowMesh.current.quaternion.copy(camera.quaternion);
    light.current.position.copy(g.position);
    light.current.intensity = 6 * l.glow * flicker;
  });

  // The point light is always mounted (at zero when off) so lighting it never recompiles shaders.
  return (
    <>
      <group ref={group} visible={false}>
        <mesh geometry={kit.thread} material={kit.line} />
        <mesh geometry={kit.cap} material={kit.gold} position={[0, 0.26, 0]} />
        <mesh geometry={kit.body} material={kit.paper} />
        <mesh
          geometry={kit.cap}
          material={kit.gold}
          position={[0, -0.26, 0]}
          scale={[0.8, 1, 0.8]}
        />
        <mesh
          ref={glowMesh}
          geometry={kit.disc}
          material={kit.glow}
          renderOrder={6}
        />
      </group>
      {/* outside the group: a hidden light would drop out of the light count and recompile */}
      <pointLight
        ref={light}
        color="#ffb46b"
        intensity={0}
        distance={5}
        decay={1.6}
        position={[0, -40, 0]}
      />
    </>
  );
}
