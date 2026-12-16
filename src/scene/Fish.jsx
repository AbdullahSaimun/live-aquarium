import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import { SPECIES } from '../data/species';
import { world, removePellet, queueEffect } from '../sim/world';
import { createRuntime, updateFish, fishScale } from '../sim/fishBrain';
import { eatPellet, petFish, selectFish, FLIP_TIME, LOOP_TIME } from '../state/store';
import { labelEls, bumpLabels } from '../state/labels';
import { sphereGeo, hitMat, createFishMaterials, applyPalette, disposeFishMaterials } from './fishParts';
import FishModel from './FishModel';

const screen = new THREE.Vector3();
const local = new THREE.Vector3();
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export default function Fish({ fish }) {
  const def = SPECIES[fish.species];
  const palette = def.colors[fish.colorIdx] || def.colors[0];
  const mats = useMemo(() => createFishMaterials(), []);
  const rt = useMemo(() => createRuntime(fish), [fish]);
  const root = useRef();
  const pose = useRef();
  const parts = useRef();
  const lastEmote = useRef(null);
  const curScale = useRef(fishScale(fish));
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);

  const healthStep = Math.round(fish.health * 10) / 10;
  useEffect(() => applyPalette(mats, palette, healthStep), [mats, palette, healthStep]);
  useEffect(() => () => disposeFishMaterials(mats), [mats]);
  useEffect(() => {
    world.runtime.set(fish.id, rt);
    delete fish.spawnAt;
    return () => world.runtime.delete(fish.id);
  }, [fish, rt]);

  useFrame(({ camera, size }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const ate = updateFish(fish, rt, dt, world.runtime.values());
    if (ate && ate.active) {
      eatPellet(fish, ate);
      removePellet(ate);
    }

    const t = world.time;
    const target = fishScale(fish);
    curScale.current += (target - curScale.current) * Math.min(1, dt * 1.5);
    const s = curScale.current;

    root.current.position.copy(rt.pos);
    // At night, a fish swimming briskly stirs up glowing plankton behind it.
    if (world.light < 0.35 && world.detail !== 'low' && rt.vel.lengthSq() > 0.25) {
      rt.glowTrail = (rt.glowTrail || 0) - dt;
      if (rt.glowTrail <= 0) {
        rt.glowTrail = 0.35 + Math.random() * 0.4;
        queueEffect('sparkles', rt.pos, 1);
      }
    }
    const g = pose.current;
    g.scale.setScalar(s);
    // Barrel roll after a tap: eased full turn around the body axis.
    let roll = 0;
    if (rt.flip > 0) {
      rt.flip = Math.max(0, rt.flip - dt);
      const k = 1 - rt.flip / FLIP_TIME;
      roll = ease(k) * Math.PI * 2;
    }
    // Somersault after a tap: a quick vertical loop.
    let loop = 0;
    if (rt.loop > 0) {
      rt.loop = Math.max(0, rt.loop - dt);
      loop = -ease(1 - rt.loop / LOOP_TIME) * Math.PI * 2;
    }
    // A fainted fish rolls belly-up, wobbling a little, until it comes round.
    roll += rt.faint * (Math.PI * 0.85 + Math.sin(t * 2 + rt.tailPhase) * 0.15);
    // Glance: turn the head a little towards whatever caught its eye.
    let glance = 0;
    if (rt.lookTime > 0) {
      const want = Math.atan2(rt.look.x - rt.pos.x, rt.look.z - rt.pos.z) - rt.yaw;
      glance = THREE.MathUtils.clamp(Math.atan2(Math.sin(want), Math.cos(want)), -0.5, 0.5) * Math.min(1, rt.lookTime);
    }
    rt.glance += (glance - rt.glance) * Math.min(1, dt * 3);
    // The head leads into a turn, the body follows.
    const lead = THREE.MathUtils.clamp(rt.turnRate * 0.12, -0.25, 0.25);
    g.rotation.set(rt.pitch + loop, rt.yaw + lead + rt.glance, roll + rt.bank + Math.sin(t * 13 + rt.tailPhase) * 0.22 * rt.wiggle, 'YXZ');
    g.position.y = Math.abs(Math.sin(t * 7)) * 0.15 * rt.wiggle * (rt.happyTimer > 0 ? 1 : 0.3);
    // Whole-body wave: the shader needs this fish's space and how hard it is swimming.
    g.updateWorldMatrix(true, false);
    mats.swim.inv.value.copy(g.matrixWorld).invert();
    const drive = Math.min(1, rt.thrust * 0.8 + rt.vel.length() / 3);
    const flinch = rt.startle > 0 ? 0.45 : 0;
    const bz = def.body[2];
    const curve = THREE.MathUtils.clamp(rt.turnRate * 0.1 + (rt.startle > 0 ? rt.flinchSide * 0.5 : 0), -0.5, 0.5);
    rt.curve = (rt.curve || 0) + (curve - (rt.curve || 0)) * Math.min(1, dt * 8);
    mats.swim.wave.value.set(
      rt.tailPhase - 0.6,
      bz * (0.035 + drive * 0.1 + rt.wiggle * 0.05 + flinch * 0.1),
      bz * rt.curve,
      bz,
    );

    const p = parts.current;
    if (p) {
      const sway = Math.sin(rt.tailPhase);
      // The faster it swims, the wider the tail sweeps; the body bends the other way in an S.
      p.tail.current.rotation.y = sway * (0.1 + drive * 0.36 + rt.wiggle * 0.25 + flinch);
      p.body.current.rotation.y = -sway * (0.015 + drive * 0.04 + flinch * 0.15);
      // Pectoral fins scull quickly while hovering and tuck in during a fast burst.
      const scull = rt.hover > 0 ? 1 : 1 - drive * 0.6;
      const flap = Math.sin(t * (rt.hover > 0 ? 9 : 5) * rt.tempo + rt.tailPhase * 0.3) * 0.35 * scull;
      p.finL.current.rotation.set(0, 0.5 + flap * 0.5, flap);
      p.finR.current.rotation.set(0, -0.5 - flap * 0.5, -flap);
      // Pufferfish: blow up into a round, spiky ball.
      if (p.spikes.current) {
        p.body.current.scale.setScalar(1 + rt.puff * 0.6);
      } else {
        // Breathing: a slow, barely-there swell of the body.
        const breath = 1 + Math.sin(t * rt.breathRate) * 0.012;
        p.body.current.scale.set(breath, breath, 1);
      }
      if (p.spikes.current) {
        p.spikes.current.visible = rt.puff > 0.04;
        p.spikes.current.children.forEach((m) => m.scale.setScalar(Math.max(0.001, rt.puff)));
      }
      p.hat.current.visible = world.party;
      // Blinks now and then, a little faster when excited.
      rt.nextBlink = (rt.nextBlink ?? 2 + Math.random() * 4) - dt * (rt.happyTimer > 0 ? 2 : 1);
      if (rt.nextBlink <= 0) {
        rt.nextBlink = 2.5 + Math.random() * 5;
        rt.blink = Math.random() < 0.2 ? 0.42 : 0.16; // sometimes a double blink
      }
      rt.blink = Math.max(0, (rt.blink || 0) - dt);
      const bk = rt.blink > 0.26 ? (rt.blink - 0.26) / 0.16 : rt.blink < 0.16 ? rt.blink / 0.16 : 0;
      const shut = Math.sin(Math.min(1, bk) * Math.PI);
      const eyeY = Math.max(0.08, (1 - rt.squint * 0.8) * (1 - shut * 0.92));
      p.eyeL.current.scale.y = eyeY;
      p.eyeR.current.scale.y = eyeY;
      // Eyes follow what the fish is looking at; otherwise small darting glances.
      rt.nextSaccade = (rt.nextSaccade ?? 1) - dt;
      if (rt.nextSaccade <= 0) {
        rt.nextSaccade = 0.6 + Math.random() * 2.2;
        rt.saccade = (Math.random() - 0.5) * 0.7;
      }
      let eyeYaw = rt.saccade || 0;
      let eyePitch = 0;
      if (rt.lookTime > 0) {
        local.copy(rt.look);
        g.worldToLocal(local);
        eyeYaw = THREE.MathUtils.clamp(Math.atan2(local.x, Math.max(0.2, local.z)), -0.6, 0.6);
        eyePitch = THREE.MathUtils.clamp(-Math.atan2(local.y, Math.max(0.3, Math.abs(local.z))), -0.4, 0.4);
      }
      rt.eyeYaw = (rt.eyeYaw || 0) + (eyeYaw - (rt.eyeYaw || 0)) * Math.min(1, dt * 14);
      rt.eyePitch = (rt.eyePitch || 0) + (eyePitch - (rt.eyePitch || 0)) * Math.min(1, dt * 10);
      p.eyeL.current.rotation.set(rt.eyePitch, rt.eyeYaw, 0);
      p.eyeR.current.rotation.set(rt.eyePitch, rt.eyeYaw, 0);
    }

    // Pin this fish's DOM label just above its head.
    const el = labelEls.get(fish.id);
    if (el) {
      screen.copy(rt.pos);
      screen.y += def.body[1] * s + 0.3;
      screen.project(camera);
      if (screen.z < 1) {
        const x = ((screen.x + 1) / 2) * size.width;
        const y = ((1 - screen.y) / 2) * size.height;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    }
    if (rt.emote !== lastEmote.current) {
      lastEmote.current = rt.emote;
      bumpLabels();
    }
  });

  // Press and hold: the fish stops, turns to you and shows a little love; let go and it swims on.
  const hold = useRef({ timer: 0, held: false });
  const release = () => {
    clearTimeout(hold.current.timer);
    rt.held = 0;
  };
  const onDown = (e) => {
    e.stopPropagation();
    clearTimeout(hold.current.timer);
    hold.current.held = false;
    hold.current.timer = setTimeout(() => {
      hold.current.held = true;
      rt.held = 1;
      rt.happyTimer = Math.max(rt.happyTimer, 1.2);
      queueEffect('hearts', rt.pos, 3);
      selectFish(fish.id);
    }, 450);
  };
  const onClick = (e) => {
    e.stopPropagation();
    release();
    if (hold.current.held) {
      hold.current.held = false; // that was a hold, not a tap
      return;
    }
    petFish(fish);
  };
  const bz = def.body[2];
  return (
    <group ref={root}>
      <group ref={pose}>
        <FishModel ref={parts} species={fish.species} mats={mats} />
        <mesh
          geometry={sphereGeo}
          material={hitMat}
          scale={[Math.max(0.95, def.body[0] * 1.9), Math.max(0.95, def.body[1] * 1.8), bz * 1.9]}
          onClick={onClick}
          onPointerDown={onDown}
          onPointerUp={release}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => {
            setHovered(false);
            release();
          }}
        />
      </group>
    </group>
  );
}
