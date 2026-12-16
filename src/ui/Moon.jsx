import { useMemo } from 'react';
import { moonAge, isFullMoon } from '../data/oceanCalendar';

const SYNODIC = 29.530588853;

// The real moon, tonight's phase, seen wobbling through the water above the tank at night.
// The lit part is a half-disc plus an elliptical terminator, worked out from the moon's age.
export default function Moon() {
  const { path, full } = useMemo(() => {
    const age = moonAge();
    const r = 30;
    const k = Math.cos((2 * Math.PI * age) / SYNODIC); // 1 = new, -1 = full
    const rx = Math.abs(k) * r;
    const waxing = age < SYNODIC / 2;
    // First the lit side's outer edge, top to bottom; then back up along the terminator.
    const outer = waxing ? 1 : 0;
    const inner = waxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
    return {
      path: `M 0 ${-r} A ${r} ${r} 0 0 ${outer} 0 ${r} A ${rx.toFixed(2)} ${r} 0 0 ${inner} 0 ${-r} Z`,
      full: isFullMoon(),
    };
  }, []);
  return (
    <div className={`moon${full ? ' is-full' : ''}`} aria-hidden="true">
      <svg viewBox="-40 -40 80 80">
        <defs>
          <radialGradient id="moonLit" cx="40%" cy="35%" r="75%">
            <stop offset="0" stopColor="#fffdf3" />
            <stop offset="0.7" stopColor="#f1eedd" />
            <stop offset="1" stopColor="#d9dcd2" />
          </radialGradient>
          <clipPath id="moonClip">
            <path d={path} />
          </clipPath>
        </defs>
        <circle r="30" fill="#c8d4f0" opacity="0.1" />
        <path d={path} fill="url(#moonLit)" />
        {/* a few soft maria so it reads as the moon, not a lamp */}
        <g fill="#cfd0c6" opacity="0.35" clipPath="url(#moonClip)">
          <circle cx="-8" cy="-6" r="6" />
          <circle cx="7" cy="5" r="4.5" />
          <circle cx="-3" cy="12" r="3.5" />
        </g>
      </svg>
    </div>
  );
}
