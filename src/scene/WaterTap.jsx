import * as THREE from 'three';
import { tapWater, getState, sfx } from '../state/store';
import { world, queueEffect } from '../sim/world';

const backdropGeo = new THREE.PlaneGeometry(80, 40);
const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
const dropPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6); // z = 0.6, mid-tank depth
const point = new THREE.Vector3();

// Invisible backdrop behind the whole tank: a tap on open water drops food at that spot.
// Fish and pellets sit in front of it, so tapping them still selects or drags them.
export default function WaterTap() {
  const onClick = (e) => {
    if (e.delta > 10) return; // a drag, not a tap
    e.stopPropagation();
    if (e.ray.intersectPlane(dropPlane, point)) {
      queueEffect('ripples', point, 1); // a ring of light where the water was touched
      // ...and rings on the surface above it, strongest when the tap is near the top.
      const slot = world.surfaceTaps[world.surfaceTapNext++ % world.surfaceTaps.length];
      slot.set(point.x, point.z - 1.5, world.time, 0.35 + 0.65 * Math.min(1, Math.max(0, (point.y + 0.5) / 3)));
      sfx('note'); // every touch is a note of a soft melody
      tapWater(point);
    }
  };
  // Moving a finger or cursor through the water: fish nearby may come and follow it.
  const onMove = (e) => {
    if (getState().subDriving || !e.ray.intersectPlane(dropPlane, point)) return;
    const f = world.finger;
    const gap = Math.max(0.016, world.time - f.time);
    const v = gap < 0.3 ? point.distanceTo(f.pos) / gap : 0;
    f.speed += (v - f.speed) * 0.5;
    f.pos.copy(point);
    f.time = world.time;
  };
  return <mesh geometry={backdropGeo} material={hiddenMat} position={[0, 0, -8]} onClick={onClick} onPointerMove={onMove} />;
}
