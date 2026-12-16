import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useStore, selectFish, getState } from '../state/store';
import * as THREE from 'three';
import { world } from '../sim/world';
import { playDive, DIVE_TIME, quietFor, TOUR_AFTER } from '../state/cinema';

const camGoal = new THREE.Vector3();
const lookGoal = new THREE.Vector3();
import Seabed from './Seabed';
import DepthLayers from './DepthLayers';
import TouchRipples from './TouchRipples';
import Lantern from './Lantern';
import Goby from './Goby';
import GlowTrail from './GlowTrail';
import SandWriting from './SandWriting';
import Bottle from './Bottle';
import DepthSpecks from './DepthSpecks';
import Coral from './Coral';
import Plants from './Plants';
import Bubbles from './Bubbles';
import School from './School';
import FoodPellets from './FoodPellets';
import Hearts from './Hearts';
import AsmaDiver from './AsmaDiver';
import WaterTap from './WaterTap';
import TreasureChest from './TreasureChest';
import Shark from './Shark';
import Turtle from './Turtle';
import Crab from './Crab';
import Starfish from './Starfish';
import Octopus from './Octopus';
import Jellyfish from './Jellyfish';
import Seahorse from './Seahorse';
import Shrimp from './Shrimp';
import Lobster from './Lobster';
import Visitors from './Visitors';
import DayNight from './DayNight';
import SeaSnow from './SeaSnow';
import Balloons from './Balloons';
import Rocks from './Rocks';
import SeabedScatter from './SeabedScatter';
import Algae from './Algae';
import Critters from './Critters';
import GiantClam from './GiantClam';
import GardenEels from './GardenEels';
import FishSchool from './FishSchool';
import WaterSurface from './WaterSurface';
import Decorations from './Decorations';
import HermitCrab from './HermitCrab';
import Cuttlefish from './Cuttlefish';
import Nudibranchs from './Nudibranchs';
import Stingray from './Stingray';
import MorayEel from './MorayEel';
import NightLife from './NightLife';
import HiddenFriends from './HiddenFriends';
import StaticBatch from './StaticBatch';
import WildFish from './WildFish';
import Submarine from './Submarine';
import SubGear from './SubGear';
import OceanTrash from './OceanTrash';
import Parrotfish from './Parrotfish';
import CoralSpawn from './CoralSpawn';
import ClownNest from './ClownNest';
import OceanEvents from './OceanEvents';
import CoralSprouts from './CoralSprouts';
import LilyPetals from './LilyPetals';
import HiddenHeart from './HiddenHeart';
import LoveCoral from './LoveCoral';
import { underwaterStrength } from './underwater';
import { sheenStrength } from './reefLayout';

const PIXEL_RATIO = window.devicePixelRatio || 1;
const MAX_DPR = Math.min(1.5, PIXEL_RATIO);
const SLOW_KEY = 'my-little-ocean:slow-device';
const WARM_UP = 12000; // ms after the page opens before frame rate counts
const bornAt = performance.now();
const FOV = 45;
const BASE_Z = 11;

// Fits the tank to the screen and adds a gentle pointer parallax. Portrait screens pull the
// camera back a little, narrow the swim area and let fish use the extra height instead.
// The button rail on the left covers `world.viewInset` pixels: the picture is shifted right by half
// of that, so the tank is centred in the free space and no fish swims behind the buttons.
function CameraRig({ calm }) {
  const { camera, size } = useThree();
  const aspect = size.width / size.height;
  const camZ = aspect < 1 ? BASE_Z + (1 - aspect) * 5.5 : BASE_Z;
  const inset = useRef(0); // eased towards world.viewInset, so tucking the rail glides
  const applied = useRef(NaN);
  const zoomOut = useRef(1); // portrait screens step back a little to win back the rail's width
  const look = useRef(new THREE.Vector3(0, -0.2, 0)); // where the camera looks, eased
  const tour = useRef({ on: false, start: 0, shot: -1, kind: 'wide', fish: null, dir: 1 });
  // The dive waits for smooth frames (the first ones compile shaders), then runs on its own clock.
  const dive = useRef(playDive && !calm ? { t: 0, smooth: 0 } : null);

  useEffect(() => {
    applied.current = NaN; // screen size changed: re-apply the offset and bounds
    world.bounds.maxY = aspect < 0.8 ? 2.3 : 1.6;
  }, [aspect, camZ, size.width, size.height]);

  useFrame((state, dt) => {
    const target = Math.min(world.viewInset || 0, size.width * 0.4);
    inset.current += (target - inset.current) * (1 - Math.exp(-Math.min(dt, 0.1) * 6));
    if (Math.abs(target - inset.current) < 0.5) inset.current = target;
    if (inset.current !== applied.current) {
      const off = inset.current;
      applied.current = off;
      if (off > 0) camera.setViewOffset(size.width, size.height, -off / 2, 0, size.width, size.height);
      else camera.clearViewOffset();
      zoomOut.current = aspect < 1 ? 1 + 0.5 * (off / size.width) : 1;
      const halfW = camZ * zoomOut.current * Math.tan((FOV / 2) * (Math.PI / 180)) * aspect;
      const covered = (off / size.width) * halfW; // world units hidden by the rail on each side
      const maxX = Math.max(1.4, Math.min(6.5, halfW - covered - 0.7));
      world.bounds.minX = -maxX;
      world.bounds.maxX = maxX;
    }

    const dtc = Math.min(dt, 0.1);
    const t = world.time;
    const st = getState();
    const elapsed = state.clock.elapsedTime;

    // --- The idle tour: after a long quiet spell, the camera glides round the reef by itself.
    const touring =
      !calm &&
      !st.panel &&
      !st.selectedId &&
      !st.followId &&
      !st.creatureId &&
      !st.subDriving &&
      !st.settings.observeMode &&
      quietFor() > TOUR_AFTER &&
      !dive.current &&
      !document.querySelector('.love-overlay, .card, .welcome-backdrop');
    if (touring !== tour.current.on) {
      tour.current.on = touring;
      tour.current.start = elapsed;
      tour.current.shot = -1;
      document.documentElement.toggleAttribute('data-tour', touring);
    }

    let k = 1 - Math.exp(-dtc * 2);
    if (touring) {
      const T = tour.current;
      const SHOT = 16;
      const shot = Math.floor((elapsed - T.start) / SHOT);
      const u = ((elapsed - T.start) % SHOT) / SHOT; // 0..1 through this shot
      if (shot !== T.shot) {
        T.shot = shot;
        const fish = [...world.runtime.values()];
        T.fish = fish.length ? fish[Math.floor(Math.random() * fish.length)] : null;
        T.kind = ['glide', T.fish ? 'follow' : 'wide', 'lookUp', 'follow', 'wide'][shot % 5];
        if (T.kind === 'follow' && !T.fish) T.kind = 'wide';
        T.dir = Math.random() < 0.5 ? -1 : 1;
      }
      const L = Math.min(4, world.bounds.maxX);
      if (T.kind === 'glide') {
        // Low along the reef, left to right, looking down into the coral.
        const x = T.dir * (u * 2 - 1) * L;
        camGoal.set(x, -0.5, 4.4);
        lookGoal.set(x + T.dir * 1.4, -1.7, -1.6);
      } else if (T.kind === 'follow') {
        // Swim alongside one fish, a little behind and above it.
        const p = T.fish.pos;
        // Kept in front of the swim zone, so other fish rarely pass between camera and subject.
        camGoal.set(p.x - Math.sin(T.fish.yaw) * 1.0, p.y + 0.35, Math.max(p.z + 3.6, 6));
        lookGoal.copy(p);
      } else if (T.kind === 'lookUp') {
        // Down on the sand, gazing up at the light coming through the surface.
        camGoal.set(Math.sin(u * Math.PI * 2) * 0.8, -1.7, 7.4);
        lookGoal.set(T.dir * 0.6, 3.2, -3.5);
      } else {
        // Pulled back, drifting slowly across the whole tank.
        camGoal.set(T.dir * Math.sin(u * Math.PI) * 1.6, 0.9, camZ * zoomOut.current + 2.2);
        lookGoal.set(0, -0.5, 0);
      }
      k = 1 - Math.exp(-dtc * (T.kind === 'follow' ? 0.9 : 0.45));
    } else if (!calm && st.followId && world.runtime.get(st.followId)) {
      // Following one fish from its card: swim alongside it, a little behind and above.
      const f = world.runtime.get(st.followId);
      const p = f.pos;
      // Never sink into the reef in front: stay above the coral tops and in front of the swim zone.
      camGoal.set(p.x - Math.sin(f.yaw) * 0.9, Math.max(p.y + 0.45, -0.3), Math.max(p.z + 3.8, 6.2));
      lookGoal.copy(p);
      k = 1 - Math.exp(-dtc * 1.1);
    } else {
      // Lean gently towards the fish whose card is open.
      const sel = calm ? null : world.runtime.get(st.selectedId);
      // The camera breathes: a slow drift, as if floating in the water in front of the reef.
      const px = calm ? 0 : state.pointer.x * 0.6 + (sel ? sel.pos.x * 0.12 : 0) + Math.sin(t * 0.07) * 0.28;
      const py = calm ? 0 : state.pointer.y * 0.3 + (sel ? sel.pos.y * 0.06 : 0) + Math.sin(t * 0.05 + 1.3) * 0.12;
      camGoal.set(px, 0.4 + py, camZ * zoomOut.current);
      lookGoal.set(0, -0.2, 0);
    }

    // --- The dive-in opening: start above the surface and sink down into the tank.
    const D = dive.current;
    if (D) {
      D.smooth = dt < 0.08 ? D.smooth + 1 : 0;
      if (D.smooth >= 4 || D.t > 0) D.t += Math.min(dt, 0.1);
    }
    if (D && D.t < DIVE_TIME) {
      const e = D.t / DIVE_TIME;
      document.documentElement.style.setProperty('--dive', e.toFixed(3));
      if (D.t > 0) document.documentElement.setAttribute('data-diving', '');
      const ease = 1 - (1 - e) ** 3;
      camera.position.set(camGoal.x, THREE.MathUtils.lerp(5.6, camGoal.y, ease), THREE.MathUtils.lerp(camGoal.z - 3, camGoal.z, ease));
      look.current.set(0, THREE.MathUtils.lerp(4.2, -0.2, Math.min(1, ease * 1.15)), THREE.MathUtils.lerp(-2, 0, ease));
      camera.lookAt(look.current);
      camera.rotateZ(Math.sin(e * Math.PI) * 0.04);
      return;
    }
    if (D) {
      dive.current = null;
      document.documentElement.removeAttribute('data-diving');
      document.documentElement.setAttribute('data-dived', '');
    }

    camera.position.lerp(camGoal, k);
    look.current.lerp(lookGoal, k);
    camera.lookAt(look.current);
    if (!calm) camera.rotateZ(Math.sin(t * 0.06 + 0.4) * 0.006); // the gentlest sway
    if (world.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * world.shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * world.shake * 0.5;
    }
  });
  return null;
}

export default function Aquarium() {
  const calm = useStore((s) => s.settings.calmMode);
  const party = useStore((s) => s.party);
  const night = useStore((s) => s.daylight === 'night');
  const lilyTheme = useStore((s) => s.settings.lilyTheme);
  // The reef grows a little with every day the tank is visited, fully grown after a month.
  const growth = Math.min(1, (useStore((s) => s.stats.visitDays) || 0) / 30);
  // A device that struggled last time starts gentle straight away, instead of stuttering first.
  const [slow, setSlow] = useState(() => {
    try {
      return window.localStorage.getItem(SLOW_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [dpr, setDpr] = useState(() => (slow ? 1 : MAX_DPR));
  const remember = (v) => {
    try {
      if (v) window.localStorage.setItem(SLOW_KEY, '1');
      else window.localStorage.removeItem(SLOW_KEY);
    } catch {
      // private mode: it simply re-measures next time
    }
  };
  // Fewer seagrass blades, pebbles and school fish on phones, in calm mode and on slow devices.
  const detail = calm || slow || Math.min(window.innerWidth, window.innerHeight) < 600 ? 'low' : 'high';

  underwaterStrength.value = calm ? 0 : detail === 'low' ? 0.6 : 1;
  sheenStrength.value = detail === 'low' ? 0.5 : 1;
  world.detail = detail;

  return (
    <Canvas
      className="aquarium-canvas"
      dpr={dpr}
      camera={{ position: [0, 0.4, BASE_Z], fov: FOV, near: 0.1, far: 60 }}
      gl={{ antialias: PIXEL_RATIO < 2, alpha: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => selectFish(null)}
      onCreated={(s) => {
        world.renderer = s; // the postcard camera renders a fresh frame from it
        if (import.meta.env.DEV) window.__ocean = s; // for measuring in the browser console
      }}
    >
      {/* Drop resolution one step at a time on slow devices and climb back slowly. After a few
          changes it settles on the lower setting, so the picture never keeps jumping. */}
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => {
          // The first seconds always stutter while shaders compile and the dive plays: not a verdict.
          if (performance.now() - bornAt < WARM_UP) return;
          setDpr((d) => Math.max(1, d - 0.25));
          setSlow(true);
          remember(true);
        }}
        onIncline={() => {
          setDpr((d) => Math.min(MAX_DPR, d + 0.25));
          // Running smoothly at full resolution again: this device copes, so forget it was slow.
          if (dpr >= MAX_DPR) {
            setSlow(false);
            remember(false);
          }
        }}
        onFallback={() => {
          if (performance.now() - bornAt < WARM_UP) return;
          setDpr(1);
          setSlow(true);
          remember(true);
        }}
      />
      <DayNight />

      <CameraRig calm={calm} />
      <WaterTap />
      <DepthLayers />
      <TouchRipples />
      <Lantern />
      <Goby />
      <GlowTrail />
      <SandWriting />
      <Bottle />
      {detail === 'high' && !calm && <DepthSpecks />}
      <Seabed />
      <Rocks />
      <Decorations calm={calm} />
      <SeabedScatter detail={detail} />
      <Algae detail={detail} />
      <Critters calm={calm} />
      <GiantClam />
      <GardenEels calm={calm} />
      <HermitCrab calm={calm} />
      <Nudibranchs />
      <Stingray calm={calm} />
      <MorayEel calm={calm} />
      <Cuttlefish calm={calm} />
      {night && <NightLife />}
      <HiddenFriends />
      <StaticBatch>
        <Coral calm={calm} growth={growth} />
        <CoralSprouts />
      </StaticBatch>
      <TreasureChest />
      <Starfish />
      <Crab />
      <Turtle />
      <Octopus calm={calm} />
      <Lobster />
      <Shrimp calm={calm} />
      <Seahorse calm={calm} />
      <Jellyfish calm={calm} />
      <FishSchool detail={detail} calm={calm} />
      {/* a golden shoal at mid-depth, swimming among the pets */}
      <FishSchool detail={detail} calm={calm} z={-1.6} color="#ffd77a" size={1.35} many={26} few={14} mingle />
      <WildFish detail={detail} />
      <Submarine />
      <SubGear />
      <OceanTrash />
      <Parrotfish />
      <CoralSpawn detail={detail} />
      <ClownNest />
      <OceanEvents />
      {lilyTheme && !calm && <LilyPetals detail={detail} />}
      <HiddenHeart />
      <LoveCoral />
      <Visitors />
      {party && <Balloons />}
      <Plants calm={calm} />
      <Bubbles ambient={calm ? 18 : 45} airStone={!calm} />
      <WaterSurface />
      {!calm && <SeaSnow />}
      <School />
      <FoodPellets />
      <Hearts />
      <AsmaDiver />
      <Shark />
    </Canvas>
  );
}
