import { useEffect, useId, useRef, useState } from 'react';
import { sfx } from '../../state/store';

// Flowers painted in SVG, all from code. Every petal is drawn pointing up from the flower's centre
// and turned into place, so petals can unfold one by one (CSS .petal, .is-open in styles.css).

// ---------- petal outlines (pointing up from 0,0; L = length, W = half width) ----------
const P = {
  star: (L, W) => `M0,0 C${W},${-L * 0.25} ${W * 0.9},${-L * 0.75} 0,${-L} C${-W * 0.9},${-L * 0.75} ${-W},${-L * 0.25} 0,0Z`,
  round: (L, W) => `M0,0 C${W * 1.15},${-L * 0.15} ${W * 1.1},${-L} 0,${-L} C${-W * 1.1},${-L} ${-W * 1.15},${-L * 0.15} 0,0Z`,
  notched: (L, W) =>
    `M0,0 C${W},${-L * 0.2} ${W * 1.15},${-L * 0.95} ${W * 0.35},${-L} L0,${-L * 0.86} L${-W * 0.35},${-L} C${-W * 1.15},${-L * 0.95} ${-W},${-L * 0.2} 0,0Z`,
  trumpet: (L, W) =>
    `M0,0 C${W * 0.5},${-L * 0.25} ${W * 0.7},${-L * 0.7} ${W * 1.35},${-L * 0.92} Q0,${-L * 1.1} ${-W * 1.35},${-L * 0.92} C${-W * 0.7},${-L * 0.7} ${-W * 0.5},${-L * 0.25} 0,0Z`,
};

// A ring of petals: count, length, width, outline, gradient id, turn offset (degrees), delay start.
function Ring({ n, L, W, shape = 'round', fill, turn = 0, start = 0, onPetal, wiggle, stroke }) {
  const d = P[shape](L, W);
  return Array.from({ length: n }, (_, i) => {
    const k = start + i;
    return (
      <g key={i} transform={`rotate(${turn + (360 / n) * i})`}>
        <g className={`petal${wiggle === k ? ' is-wiggle' : ''}`} style={{ '--i': k }} onClick={onPetal ? (e) => onPetal(e, k) : undefined}>
          <path d={d} fill={fill} stroke={stroke} strokeWidth={stroke ? 0.6 : 0} />
        </g>
      </g>
    );
  });
}

function Grad({ id, stops, r = 70 }) {
  return (
    <radialGradient id={id} cx="0" cy="0" r={r} gradientUnits="userSpaceOnUse">
      {stops.map(([o, c]) => (
        <stop key={o} offset={o} stopColor={c} />
      ))}
    </radialGradient>
  );
}

const isPale = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 225;
};

// ---------- lilies ----------
const LILY_SIZE = { star: [70, 17], bowl: [56, 21], trumpet: [78, 12], turkscap: [52, 14] };

/** One lily flower head, centred on 0,0. */
export function LilyHead({ lily, onPetal, wiggle }) {
  const uid = useId().replace(/:/g, '');
  const [L, W] = LILY_SIZE[lily.shape];
  const shape = lily.shape === 'trumpet' ? 'trumpet' : 'star';
  const grad = `lg${uid}`;
  const outer = P[shape](L, W);
  const inner = P[shape](L * 0.94, W * 0.9);
  const curl = lily.shape === 'turkscap';
  const spots = lily.spots ? [[-3.5, -12], [3, -17], [-2.5, -23], [4, -28], [-4, -33], [2.5, -38], [0, -44]] : [];
  const petal = (d, k, turn) => (
    <g key={k} transform={`rotate(${turn})`}>
      <g className={`petal${wiggle === k ? ' is-wiggle' : ''}`} style={{ '--i': k }} onClick={onPetal ? (e) => onPetal(e, k) : undefined}>
        <path d={d} fill={`url(#${grad})`} stroke={isPale(lily.petal) ? '#d8cbd6' : 'none'} strokeWidth="0.8" />
        {/* the soft line down the middle of every petal */}
        <path d={`M0,-5 Q1.5,${-L * 0.45} 0,${-L * 0.86}`} stroke={lily.throat} strokeWidth="1.6" fill="none" opacity="0.7" />
        {spots.map(([x, y], j) => (
          <circle key={j} cx={x * (W / 17)} cy={y * (L / 70)} r={1.5 - j * 0.1} fill={lily.spots} opacity="0.85" />
        ))}
        {curl && <path d={`M${-W * 0.9},${-L * 0.96} q${W * 0.9},${-16} ${W * 1.8},0 q${-W * 0.9},${9} ${-W * 1.8},0Z`} fill={lily.tip} />}
      </g>
    </g>
  );
  const stamen = curl ? L * 0.8 : L * 0.55;
  return (
    <g className="lily-head">
      <defs>
        <Grad
          id={grad}
          r={L}
          stops={[
            [0, lily.throat],
            [0.38, lily.petal],
            [1, lily.tip],
          ]}
        />
      </defs>
      {[0, 120, 240].map((a, i) => petal(outer, i, a))}
      {[60, 180, 300].map((a, i) => petal(inner, i + 3, a))}
      {/* six stamens with pollen-heavy anthers, and the pistil */}
      <g className="stamens">
        {Array.from({ length: 6 }, (_, i) => {
          const a = ((i * 60 + 18) * Math.PI) / 180;
          const x = Math.sin(a) * stamen;
          const y = -Math.cos(a) * stamen;
          return (
            <g key={i}>
              <path d={`M0,0 Q${x * 0.4},${y * 0.6 - 4} ${x},${y}`} stroke="#9cc25a" strokeWidth="1.3" fill="none" />
              <ellipse cx={x} cy={y} rx="4.2" ry="1.9" fill="#c2561b" transform={`rotate(${i * 60 + 18 + 90} ${x} ${y})`} />
            </g>
          );
        })}
        <path d={`M0,0 Q4,${-stamen * 0.5} ${stamen * 0.2},${-stamen * 1.05}`} stroke="#a9d06c" strokeWidth="2" fill="none" />
        <circle cx={stamen * 0.2} cy={-stamen * 1.05} r="3.4" fill="#7ea844" />
      </g>
      <circle r="5" fill={lily.throat} opacity="0.9" />
    </g>
  );
}

// ---------- other flowers ----------
/** One flower head (not a lily), centred on 0,0. */
export function FlowerHead({ flower, onPetal, wiggle }) {
  const uid = useId().replace(/:/g, '');
  const g = `fg${uid}`;
  const f = flower;
  const fill = `url(#${g})`;
  // White and very pale flowers get a soft outline so they still show on a light card.
  const stroke = isPale(f.color) && isPale(f.color2) ? '#d8cbd6' : undefined;
  const common = { onPetal, wiggle, stroke };
  const center = (r, dots = 0) => (
    <g>
      <circle r={r} fill={f.center} />
      {Array.from({ length: dots }, (_, i) => {
        const a = i * 2.4;
        const rr = Math.sqrt(i / dots) * r * 0.85;
        return <circle key={i} cx={Math.cos(a) * rr} cy={Math.sin(a) * rr} r={r * 0.07} fill="#000" opacity="0.25" />;
      })}
    </g>
  );
  let body;
  switch (f.look) {
    case 'rose':
      body = (
        <>
          <Ring n={5} L={48} W={24} fill={`url(#${g}b)`} {...common} />
          <Ring n={5} L={36} W={18} fill={fill} turn={36} start={5} {...common} />
          <Ring n={4} L={22} W={12} fill={f.center} turn={10} start={10} {...common} stroke="#00000022" />
          <path d="M-5,0 q5,-8 10,0 q-5,6 -8,-1" stroke="#00000033" strokeWidth="1.2" fill="none" />
        </>
      );
      break;
    case 'lotus':
      body = (
        <>
          <Ring n={8} L={60} W={14} shape="star" fill={`url(#${g}b)`} turn={22} {...common} />
          <Ring n={8} L={46} W={12} shape="star" fill={fill} start={8} {...common} />
          {center(11, 18)}
        </>
      );
      break;
    case 'cluster':
      body = [
        [0, 0],
        [-26, -10],
        [26, -8],
        [-14, 22],
        [16, 22],
        [0, -30],
      ].map(([x, y], j) => (
        <g key={j} transform={`translate(${x} ${y}) rotate(${j * 23})`}>
          <Ring n={f.id === 'shiuli' ? 6 : 5} L={15} W={7} fill={fill} start={j * 6} {...common} />
          <circle r={f.id === 'shiuli' ? 4.5 : 3} fill={f.center} />
        </g>
      ));
      break;
    case 'spike':
      body = Array.from({ length: 8 }, (_, j) => {
        const s = 1 - j * 0.08;
        return (
          <g key={j} transform={`translate(${j % 2 ? 6 : -6} ${30 - j * 15}) scale(${s})`}>
            <Ring n={f.id === 'lavender' ? 4 : 6} L={f.id === 'lavender' ? 10 : 16} W={f.id === 'lavender' ? 6 : 7} fill={fill} turn={j * 15} start={j * 6} {...common} />
            <circle r="2.5" fill={f.center} />
          </g>
        );
      });
      break;
    case 'ball':
      body = (
        <>
          <circle r="32" fill={f.color} className="petal" style={{ '--i': 0 }} />
          {Array.from({ length: 40 }, (_, i) => {
            const a = i * 2.4;
            const r = 26 + (i % 3) * 3;
            return <line key={i} x1={Math.cos(a) * 20} y1={Math.sin(a) * 20} x2={Math.cos(a) * r * 1.25} y2={Math.sin(a) * r * 1.25} stroke={f.color2} strokeWidth="1.6" strokeLinecap="round" />;
          })}
          <circle r="12" fill={f.center} opacity="0.6" />
        </>
      );
      break;
    case 'hibiscus':
      body = (
        <>
          <Ring n={5} L={56} W={30} fill={fill} {...common} />
          <path d="M0,0 L20,-62" stroke={f.color2} strokeWidth="3.2" strokeLinecap="round" />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={14 + i * 1.5} cy={-44 - i * 4} r="2.2" fill={f.center} />
          ))}
          <circle cx="21" cy="-63" r="3.5" fill="#c2102a" />
        </>
      );
      break;
    case 'pompom':
      body = (
        <>
          <Ring n={16} L={42} W={8} fill={fill} {...common} />
          <Ring n={14} L={32} W={8} fill={`url(#${g}b)`} turn={11} start={16} {...common} />
          <Ring n={10} L={19} W={7} fill={fill} turn={5} start={30} {...common} />
          <circle r="6" fill={f.center} />
        </>
      );
      break;
    case 'disc':
      body = (
        <>
          <Ring n={22} L={50} W={9} shape="star" fill={fill} {...common} />
          <Ring n={22} L={40} W={8} shape="star" fill={`url(#${g}b)`} turn={8} start={22} {...common} />
          {center(23, 70)}
        </>
      );
      break;
    case 'daisy':
      body = (
        <>
          <Ring n={20} L={46} W={6} fill={fill} {...common} />
          {center(12, 24)}
        </>
      );
      break;
    case 'tulip':
      body = (
        <g transform="translate(0 22)">
          <Ring n={1} L={64} W={24} fill={`url(#${g}b)`} {...common} />
          <g transform="rotate(-20)">
            <Ring n={1} L={60} W={21} fill={fill} start={1} {...common} />
          </g>
          <g transform="rotate(20)">
            <Ring n={1} L={60} W={21} fill={fill} start={2} {...common} />
          </g>
        </g>
      );
      break;
    case 'orchid':
      body = (
        <>
          <Ring n={3} L={50} W={11} shape="star" fill={`url(#${g}b)`} {...common} />
          <g transform="rotate(60)">
            <Ring n={2} L={42} W={22} fill={fill} turn={0} start={3} {...common} />
          </g>
          <g transform="rotate(180)">
            <Ring n={1} L={30} W={18} fill={f.color} start={5} {...common} stroke="#00000022" />
          </g>
          <circle r="6" fill={f.center} />
        </>
      );
      break;
    case 'pinwheel':
      body = (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`rotate(${i * 72}) translate(6 0) rotate(18)`}>
              <Ring n={1} L={46} W={19} fill={fill} start={i} {...common} />
            </g>
          ))}
          <circle r="7" fill={f.center} opacity="0.8" />
        </>
      );
      break;
    default: // petals5
      body = (
        <>
          <Ring n={5} L={44} W={21} shape={f.id === 'cherry' ? 'notched' : 'round'} fill={fill} {...common} />
          {center(8)}
          {Array.from({ length: 10 }, (_, i) => (
            <circle key={i} cx={Math.sin(i * 0.63) * 13} cy={-Math.cos(i * 0.63) * 13} r="1.6" fill={f.center} />
          ))}
        </>
      );
  }
  return (
    <g className="flower-head">
      <defs>
        <Grad
          id={g}
          r={58}
          stops={[
            [0, f.center],
            [0.3, f.color],
            [1, f.color2],
          ]}
        />
        <Grad
          id={`${g}b`}
          r={58}
          stops={[
            [0, f.color],
            [1, f.color2],
          ]}
        />
      </defs>
      {body}
    </g>
  );
}

// A stem with leaves, from the flower's centre (0,0) down to the bottom of a 200 × 260 picture.
export function Stem({ len = 150, color = '#4f9a3c', lily = false }) {
  return (
    <g className="stem">
      <path d={`M0,${len} C-6,${len * 0.6} 6,${len * 0.3} 0,6`} stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d={`M0,${len * 0.62} C-30,${len * 0.5} -46,${len * 0.3} -50,${len * 0.24} C-30,${len * 0.42} -12,${len * 0.55} 0,${len * 0.66}Z`} fill={color} opacity="0.92" />
      <path d={`M0,${len * 0.42} C26,${len * 0.3} 40,${len * 0.14} 44,${len * 0.06} C26,${len * 0.24} 12,${len * 0.36} 0,${len * 0.47}Z`} fill={color} opacity="0.85" />
      {lily && <path d={`M0,${len * 0.82} C-22,${len * 0.76} -34,${len * 0.66} -38,${len * 0.6} C-22,${len * 0.72} -10,${len * 0.8} 0,${len * 0.86}Z`} fill={color} opacity="0.8" />}
    </g>
  );
}

// A tiny butterfly that flutters in, lands on the flower, and flies off when tapped.
function Butterfly({ onShoo }) {
  return (
    <g className="butterfly" onClick={onShoo}>
      <g className="wing wing-l">
        <ellipse cx="-9" cy="-5" rx="10" ry="8" fill="#7ac8ff" />
        <ellipse cx="-7" cy="6" rx="7" ry="6" fill="#a98bff" />
        <circle cx="-10" cy="-6" r="2.5" fill="#fff" opacity="0.8" />
      </g>
      <g className="wing wing-r">
        <ellipse cx="9" cy="-5" rx="10" ry="8" fill="#7ac8ff" />
        <ellipse cx="7" cy="6" rx="7" ry="6" fill="#a98bff" />
        <circle cx="10" cy="-6" r="2.5" fill="#fff" opacity="0.8" />
      </g>
      <ellipse rx="1.8" ry="9" fill="#2a2440" />
      <path d="M0,-8 q-4,-7 -7,-8 M0,-8 q4,-7 7,-8" stroke="#2a2440" strokeWidth="0.8" fill="none" />
    </g>
  );
}

let sparkId = 0;

/**
 * A flower you can touch: it blooms when it appears, sways in a breeze, wiggles (and sometimes
 * drops) a petal when tapped, gives off a fragrance when smelled, perks up when watered, and a
 * butterfly comes to visit.
 */
// A slim glass bud vase the stem stands in, with a little water and light on the glass.
function BudVase({ tint }) {
  return (
    <g className="bud-vase" aria-hidden="true">
      <ellipse cx="0" cy="124" rx="34" ry="4" fill="#000" opacity="0.28" />
      <path d="M-7,74 C-7,86 -22,96 -22,110 C-22,122 22,122 22,110 C22,96 7,86 7,74 Z" fill="rgba(200,235,255,0.16)" stroke="rgba(255,255,255,0.55)" strokeWidth="1.4" />
      <path d="M-19,104 C-19,119 19,119 19,104 C12,99 -12,99 -19,104Z" fill={tint} opacity="0.22" />
      <ellipse cx="0" cy="74" rx="7.5" ry="2" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" />
      <path d="M-15,98 C-18,104 -18,111 -15,116" stroke="rgba(255,255,255,0.65)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function FlowerStage({ kind, def, delay = 0, small = false, tools = true, lang = 'en', gallery = false }) {
  const [open, setOpen] = useState(false);
  const [wiggle, setWiggle] = useState(null);
  const [falling, setFalling] = useState([]);
  const [sparks, setSparks] = useState([]);
  const [perk, setPerk] = useState(0);
  const [butterfly, setButterfly] = useState('away'); // away | landed | leaving
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => {
    later(() => {
      setOpen(true);
      if (!small) sfx('bloom');
    }, 250 + delay);
    if (!small) later(() => setButterfly('landed'), 3500 + delay + Math.random() * 3000);
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, [def.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const puff = (icons, n) => {
    const add = Array.from({ length: n }, (_, i) => ({ id: ++sparkId, icon: icons[i % icons.length], x: 30 + Math.random() * 40, d: Math.random() * 0.5 }));
    setSparks((s) => [...s, ...add]);
    later(() => setSparks((s) => s.filter((p) => !add.includes(p))), 2400);
  };
  const onPetal = (e, k) => {
    e.stopPropagation();
    setWiggle(k);
    later(() => setWiggle(null), 600);
    sfx('petal');
    // Sometimes a petal lets go and drifts down.
    if (Math.random() < 0.35) {
      const p = { id: ++sparkId, x: 35 + Math.random() * 30 };
      setFalling((f) => [...f, p]);
      later(() => setFalling((f) => f.filter((q) => q !== p)), 2800);
    }
  };
  const smell = () => {
    sfx('chime');
    puff(['✨', '💫', '🌸', '✨'], 8);
  };
  const water = () => {
    sfx('bubbles');
    puff(['💧', '💧', '✨'], 6);
    setPerk((n) => n + 1);
  };
  const shoo = (e) => {
    e.stopPropagation();
    setButterfly('leaving');
    sfx('pop');
    later(() => setButterfly('away'), 1200);
    later(() => setButterfly('landed'), 9000 + Math.random() * 6000);
  };
  const isLily = kind === 'lily';
  const petalColor = isLily ? def.petal : def.color;
  const bn = lang === 'bn';

  return (
    <div className={`flower-stage${small ? ' is-small' : ''}`}>
      <svg viewBox="-92 -100 184 230" className={`flower-svg${open ? ' is-open' : ''}`} role="img" aria-label={bn ? def.bn : def.en}>
        {gallery && (
          <>
            <defs>
              <radialGradient id={`glow-${def.id}`}>
                <stop offset="0" stopColor={petalColor} stopOpacity="0.45" />
                <stop offset="0.55" stopColor={petalColor} stopOpacity="0.12" />
                <stop offset="1" stopColor={petalColor} stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle className="flower-glow" r="88" fill={`url(#glow-${def.id})`} />
          </>
        )}
        <g className="sway" key={perk} style={{ '--sway-delay': `${(delay % 900) / 1000}s` }}>
          <g className={perk ? 'perk' : ''}>
            <Stem len={118} lily={isLily} />
            <g transform="translate(0 0)">{isLily ? <LilyHead lily={def} onPetal={onPetal} wiggle={wiggle} /> : <FlowerHead flower={def} onPetal={onPetal} wiggle={wiggle} />}</g>
          </g>
        </g>
        {gallery && <BudVase tint={petalColor} />}
        {butterfly !== 'away' && (
          <g className={`butterfly-path is-${butterfly}`}>
            <Butterfly onShoo={shoo} />
          </g>
        )}
      </svg>
      {falling.map((p) => (
        <span key={p.id} className="falling-petal" style={{ left: `${p.x}%`, background: petalColor }} />
      ))}
      {sparks.map((s) => (
        <span key={s.id} className="flower-spark" style={{ left: `${s.x}%`, animationDelay: `${s.d}s` }}>
          {s.icon}
        </span>
      ))}
      {tools && (
        <div className="flower-tools">
          <button type="button" onClick={water} aria-label={bn ? 'পানি দাও' : 'Water'} title={bn ? 'পানি দাও' : 'Water'}>
            💧
          </button>
          <button type="button" onClick={smell} aria-label={bn ? 'গন্ধ নাও' : 'Smell'} title={bn ? 'গন্ধ নাও' : 'Smell'}>
            🌬️
          </button>
        </div>
      )}
    </div>
  );
}
