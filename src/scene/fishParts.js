import * as THREE from 'three';
import { addSheen } from './underwater';

// Shared, app-lifetime geometries and materials for every fish (built once, reused by all).

function finGeometry(draw) {
  const shape = new THREE.Shape();
  draw(shape);
  const geo = new THREE.ShapeGeometry(shape, 10);
  // Shape is drawn in XY with +x pointing backwards along the body; turn it into the fish's YZ plane.
  geo.rotateY(Math.PI / 2);
  return geo;
}

export const sphereGeo = new THREE.SphereGeometry(1, 22, 16);
export const smallSphereGeo = new THREE.SphereGeometry(1, 12, 10);

export const TAILS = {
  round: finGeometry((s) => {
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.25, 0.48, 0.62, 0.42);
    s.quadraticCurveTo(0.78, 0, 0.62, -0.42);
    s.quadraticCurveTo(0.25, -0.48, 0, 0);
  }),
  fork: finGeometry((s) => {
    s.moveTo(0, 0.05);
    s.quadraticCurveTo(0.35, 0.3, 0.68, 0.62);
    s.quadraticCurveTo(0.5, 0, 0.68, -0.62);
    s.quadraticCurveTo(0.35, -0.3, 0, -0.05);
  }),
  fan: finGeometry((s) => {
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.45, 0.75, 0.78, 0.62);
    s.quadraticCurveTo(0.95, 0, 0.78, -0.62);
    s.quadraticCurveTo(0.45, -0.75, 0, 0);
  }),
  flowy: finGeometry((s) => {
    s.moveTo(0, 0.08);
    s.bezierCurveTo(0.4, 0.5, 0.9, 1.05, 1.3, 0.75);
    s.quadraticCurveTo(1.15, 0, 1.3, -0.75);
    s.bezierCurveTo(0.9, -1.05, 0.4, -0.5, 0, -0.08);
  }),
};

export const DORSALS = {
  round: finGeometry((s) => {
    s.moveTo(-0.35, 0);
    s.quadraticCurveTo(0, 0.38, 0.38, 0.06);
    s.lineTo(0.42, -0.05);
    s.lineTo(-0.35, -0.05);
  }),
  long: finGeometry((s) => {
    s.moveTo(-0.55, 0);
    s.quadraticCurveTo(-0.1, 0.32, 0.6, 0.18);
    s.lineTo(0.66, -0.05);
    s.lineTo(-0.55, -0.05);
  }),
  tall: finGeometry((s) => {
    s.moveTo(-0.35, 0);
    s.quadraticCurveTo(0.05, 0.6, 0.55, 0.14);
    s.lineTo(0.55, -0.05);
    s.lineTo(-0.35, -0.05);
  }),
  sail: finGeometry((s) => {
    s.moveTo(-0.2, 0);
    s.quadraticCurveTo(0.15, 0.7, 0.75, 1.0);
    s.quadraticCurveTo(0.5, 0.35, 0.45, -0.05);
    s.lineTo(-0.2, -0.05);
  }),
  // Batfish: a very tall fin sweeping up and back, mirrored underneath as the belly fin.
  bat: finGeometry((s) => {
    s.moveTo(-0.3, 0);
    s.quadraticCurveTo(-0.1, 0.95, 0.6, 1.15);
    s.quadraticCurveTo(0.62, 0.5, 0.55, -0.05);
    s.lineTo(-0.3, -0.05);
  }),
  flowy: finGeometry((s) => {
    s.moveTo(-0.15, 0);
    s.quadraticCurveTo(0.3, 0.65, 0.85, 0.4);
    s.quadraticCurveTo(0.6, 0.1, 0.5, -0.05);
    s.lineTo(-0.15, -0.05);
  }),
};

// Pufferfish spikes: little cones pointing out from the body, spread evenly over a sphere.
export const spikeGeo = new THREE.ConeGeometry(0.07, 0.22, 5);
spikeGeo.translate(0, 0.11, 0);
const UP = new THREE.Vector3(0, 1, 0);
export const SPIKE_DIRS = Array.from({ length: 30 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 30) * 2;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996; // golden angle
  const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  return { dir, quat: new THREE.Quaternion().setFromUnitVectors(UP, dir) };
}).filter(({ dir }) => dir.z > -0.75); // none sticking out through the tail

// Birthday party hat: a striped cone with a pom-pom (shown only on Asma's birthday).
export const hatGeo = new THREE.ConeGeometry(1, 2.4, 14);
hatGeo.translate(0, 1.2, 0);
export const hatBandGeo = new THREE.TorusGeometry(0.62, 0.12, 6, 16);
export const HAT_MATS = ['#ff7eb6', '#8fd3ff', '#ffd23f', '#a98bff', '#7ee0b5'].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.45 }),
);
export const pomMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });

export const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });
export const pupilMat = new THREE.MeshBasicMaterial({ color: '#1d1b33' });
export const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
export const blushMat = new THREE.MeshBasicMaterial({ color: '#ff8fb1', transparent: true, opacity: 0.55, depthWrite: false });
export const hitMat = new THREE.MeshBasicMaterial({ visible: false });

// Whole-body swimming: a travelling wave runs from behind the head to the tail, plus a C-bend
// into turns. Runs on every part of one fish in that fish's own space, so stripes, spots and
// fins all bend together. `swim` is shared by the three materials of one fish.
const BEND = /* glsl */ `
  #include <begin_vertex>
  {
    mat4 fbRel = uFishInv * modelMatrix;
    vec3 fbP = (fbRel * vec4(transformed, 1.0)).xyz;
    float fbBack = clamp((uSwim.w * 0.35 - fbP.z) / (uSwim.w * 1.9), 0.0, 1.2);
    float fbOff = (uSwim.y * sin(uSwim.x + fbP.z * 2.6 / uSwim.w) + uSwim.z) * fbBack * fbBack;
    transformed += inverse(mat3(fbRel)) * vec3(fbOff, 0.0, 0.0);
  }
`;

function addBend(material, swim, key) {
  const prev = material.onBeforeCompile;
  const own = prev !== THREE.Material.prototype.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (own) prev.call(material, shader, renderer);
    else THREE.Material.prototype.onBeforeCompile.call(material, shader);
    shader.uniforms.uFishInv = swim.inv;
    shader.uniforms.uSwim = swim.wave;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uFishInv;\nuniform vec4 uSwim;')
      .replace('#include <begin_vertex>', BEND);
  };
  material.customProgramCacheKey = () => key + '-bend';
  return material;
}

export function createFishMaterials() {
  // wave: x = phase, y = wave size, z = turn bend, w = half body length
  const swim = { inv: { value: new THREE.Matrix4() }, wave: { value: new THREE.Vector4(0, 0, 0, 1) } };
  return {
    body: addBend(addSheen(new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.08 }), 0.22, 'fish-body'), swim, 'fish-body'),
    fin: addBend(addSheen(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }), 0.3, 'fish-fin', true), swim, 'fish-fin'),
    accent: addBend(new THREE.MeshStandardMaterial({ roughness: 0.5 }), swim, 'fish-accent'),
    swim,
  };
}

const PALE = new THREE.Color('#9aa3b5');

// Starving fish lose their colour: blend towards grey as health drops.
export function applyPalette(mats, palette, health = 1) {
  const fade = (1 - Math.min(1, health)) * 0.65;
  mats.body.color.set(palette.body).lerp(PALE, fade);
  mats.body.emissive.copy(mats.body.color).multiplyScalar(0.12);
  mats.fin.color.set(palette.fin).lerp(PALE, fade);
  mats.accent.color.set(palette.accent).lerp(PALE, fade * 0.5);
}

export function disposeFishMaterials(mats) {
  Object.values(mats).forEach((m) => m.dispose?.());
}
