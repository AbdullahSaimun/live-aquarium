import { useEffect, useRef, useState } from 'react';
import { useStore, sfx, toast } from '../state/store';
import { BOUQUET, keepBouquet } from '../data/flowers';
import { LilyHead } from './flowers/Painted';

// Where each lily sits in the fan: x, y of the flower head, tilt (degrees), size.
const FAN = [
  [-78, -64, -34, 0.5],
  [-40, -98, -16, 0.56],
  [0, -112, 0, 0.6],
  [40, -98, 16, 0.56],
  [78, -64, 34, 0.5],
  [-48, -40, -24, 0.48],
  [48, -40, 24, 0.48],
  [0, -58, 4, 0.52],
];

let sparkId = 0;

// The birthday lily bouquet: wrapped in paper with a satin ribbon. Tap the ribbon to unwrap it, then the
// lilies bloom one by one. Tap each lily to learn its name and meaning; smell the bouquet; keep it.
export default function Bouquet({ age, onDone }) {
  const lang = useStore((s) => s.settings.factLang);
  const bn = lang === 'bn';
  const [stage, setStage] = useState('wrapped'); // wrapped | open
  const [shown, setShown] = useState(0); // lilies in bloom so far
  const [picked, setPicked] = useState(null);
  const [seen, setSeen] = useState(() => new Set());
  const [sparks, setSparks] = useState([]);
  const [kept, setKept] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const unwrap = () => {
    if (stage !== 'wrapped') return;
    setStage('open');
    sfx('giggle');
    BOUQUET.forEach((_, i) =>
      timers.current.push(
        setTimeout(() => {
          setShown(i + 1);
          sfx('bloom');
        }, 500 + i * 380),
      ),
    );
  };
  const tapLily = (i) => {
    if (stage !== 'open' || i >= shown) return;
    setPicked(i);
    sfx('chime');
    setSeen((s) => new Set(s).add(i));
  };
  const smell = () => {
    sfx('chime');
    const add = Array.from({ length: 12 }, (_, i) => ({ id: ++sparkId, icon: ['✨', '🌸', '💫', '💖'][i % 4], x: 15 + Math.random() * 70, d: Math.random() * 0.6 }));
    setSparks((s) => [...s, ...add]);
    timers.current.push(setTimeout(() => setSparks((s) => s.filter((p) => !add.includes(p))), 2600));
  };
  const keep = () => {
    keepBouquet(age);
    setKept(true);
    sfx('treasure');
    toast(bn ? 'তোমার লিলির তোড়া ফুলদানিতে রাখা হলো 🏺' : 'Your lily bouquet is in your vase forever 🏺', '💐', 3500, bn ? 'bn' : '');
  };
  const lily = picked !== null ? BOUQUET[picked] : null;
  const allSeen = seen.size === BOUQUET.length;

  return (
    <div className="bday-scene bouquet-scene">
      <h2 className="bday-title">{bn ? 'তোমার জন্য লিলির তোড়া 💐' : 'A bouquet of lilies for you 💐'}</h2>
      <p className={`bday-hint${bn ? ' bn' : ''}`}>
        {stage === 'wrapped'
          ? bn
            ? 'ফিতাটা ছুঁয়ে খোলো 🎀'
            : 'Tap the ribbon to unwrap it 🎀'
          : allSeen
            ? bn
              ? 'প্রতিটা লিলি তোমার জন্য একটা দোয়া, আসমা 💖'
              : 'Every lily is a wish for you, Asma 💖'
            : bn
              ? 'প্রতিটা লিলি ছুঁয়ে দেখো'
              : 'Tap each lily to meet it'}
      </p>
      <div className="bouquet-wrap">
        <svg viewBox="-130 -175 260 330" className={`bouquet-svg is-${stage}`} role="img" aria-label="Lily bouquet">
          {/* greenery and stems behind the flowers */}
          {FAN.map(([x, y, tilt], i) => (
            <g key={`s${i}`}>
              <path d={`M0,70 Q${x * 0.3},${(y + 70) / 2} ${x},${y}`} stroke="#4f9a3c" strokeWidth="3.5" fill="none" />
              <path d={`M${x * 0.5},${y * 0.4} c${-14 + i * 3},-18 ${-6 + i},-34 ${tilt * 0.4},-40 c-4,14 -2,28 ${6 - i},40z`} fill="#5aa845" opacity="0.85" />
            </g>
          ))}
          {/* the lilies */}
          {FAN.map(([x, y, tilt, s], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`} className={`bouquet-lily${i < shown ? ' is-open' : ''}${picked === i ? ' is-picked' : ''}`} onClick={() => tapLily(i)}>
              <circle r="70" fill="transparent" />
              <LilyHead lily={BOUQUET[i]} />
            </g>
          ))}
          {/* wrapping paper: two folded sheets that swing open */}
          <g className="paper paper-l">
            <path d="M0,150 L-112,-6 C-80,6 -40,14 -6,10 Z" fill="#ffd6e6" stroke="#fff" strokeWidth="2" />
            <path d="M0,150 L-112,-6 C-96,0 -80,4 -62,6 Z" fill="#ffc2d8" />
          </g>
          <g className="paper paper-r">
            <path d="M0,150 L112,-6 C80,6 40,14 6,10 Z" fill="#fde7f0" stroke="#fff" strokeWidth="2" />
            <path d="M0,150 L112,-6 C96,0 80,4 62,6 Z" fill="#f9cfe0" />
          </g>
          <path d="M0,150 L-46,30 L46,30 Z" fill="#ffe9f2" opacity="0.9" />
          {/* the satin ribbon and bow with her new age */}
          <g className="ribbon" onClick={unwrap}>
            <path d="M-30,78 L30,78 L28,92 L-28,92 Z" fill="#e8467a" />
            <path d="M0,85 C-26,58 -50,70 -38,86 C-30,96 -10,92 0,85 Z" fill="#ff6f9a" />
            <path d="M0,85 C26,58 50,70 38,86 C30,96 10,92 0,85 Z" fill="#ff6f9a" />
            <path d="M-4,88 L-20,124 L-10,120 L-4,128 Z M4,88 L20,124 L10,120 L4,128 Z" fill="#e8467a" />
            <circle cx="0" cy="85" r="9" fill="#ffd23f" />
            <text x="0" y="89" textAnchor="middle" fontSize="11" fontWeight="800" fill="#a3122e">
              {age}
            </text>
          </g>
        </svg>
        {sparks.map((p) => (
          <span key={p.id} className="flower-spark" style={{ left: `${p.x}%`, animationDelay: `${p.d}s` }}>
            {p.icon}
          </span>
        ))}
      </div>
      {lily && (
        <div key={picked} className={`lily-tag${bn ? ' bn' : ''}`}>
          <strong>{bn ? lily.bn : lily.en}</strong> · {bn ? lily.meaning.bn : lily.meaning.en}
        </div>
      )}
      {stage === 'open' && (
        <div className="flower-actions">
          <button className="link-btn" onClick={smell}>
            🌬️ {bn ? 'গন্ধ নাও' : 'Smell the lilies'}
          </button>
          <button className="link-btn" onClick={keep} disabled={kept}>
            {kept ? (bn ? 'ফুলদানিতে আছে ✓' : 'In your vase ✓') : bn ? '🏺 তোড়াটা রাখো' : '🏺 Keep my bouquet'}
          </button>
          <button className="btn-love" onClick={onDone}>
            {bn ? 'এবার কেক 🎂' : 'Now, the cake 🎂'}
          </button>
        </div>
      )}
    </div>
  );
}
