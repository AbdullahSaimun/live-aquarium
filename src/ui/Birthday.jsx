import { useEffect, useMemo, useRef, useState } from 'react';
import { celebrateBirthday, sfx, toast } from '../state/store';
import { birthdayStatus, husbandBirthdayStatus, BIRTHDAY, ordinal, bnNumber, letterFor, wishesFor } from '../data/birthday';
import { loveStatus, formatDate } from '../data/love';
import { FloatingHearts, SecretPrompt, Counters } from './Anniversary';
import Bouquet from './Bouquet';
import { FlowerPair } from './DailyFlower';
import { flowerForDay } from '../data/flowers';
import { useStore } from '../state/store';

const PARTY_ICONS = ['🎈', '🎉', '✨', '🎊', '💖', '🌟'];
const DAY = 24 * 60 * 60 * 1000;
const rand = (a, b) => a + Math.random() * (b - a);

// A one-off burst of paper confetti; give it a new `key` to fire again.
const PARTY_COLORS = ['#ff7eb6', '#ffd23f', '#7ee0b5', '#8fd3ff', '#c9a7ff', '#ff9f5a'];
// Gold, blush and cream, to match the cake's night velvet.
const GOLD_COLORS = ['#f3c896', '#e58aab', '#fbf0e4', '#d9a55c', '#ffd9e8', '#c97e98'];

function Confetti({ count = 36, colors = PARTY_COLORS }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: rand(-160, 160),
        y: rand(-220, -60),
        r: rand(-540, 540),
        delay: rand(0, 0.15),
        color: colors[i % colors.length],
        round: i % 3 === 0,
      })),
    [count, colors],
  );
  return (
    <div className="bday-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          className={b.round ? 'is-round' : ''}
          style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, background: b.color, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}

// ---------- scene 1: the present ----------
function Gift({ onOpened }) {
  const [open, setOpen] = useState(false);
  const tap = () => {
    if (open) return;
    setOpen(true);
    sfx('treasure');
    setTimeout(onOpened, 1300);
  };
  return (
    <div className="bday-scene">
      <p className="bday-hint">A present for you… tap to open it 🎁</p>
      <button className={`bday-gift${open ? ' is-open' : ''}`} onClick={tap} aria-label="Open the present">
        <span className="gift-lid">
          <span className="gift-bow" />
        </span>
        <span className="gift-box">
          <span className="gift-ribbon" />
        </span>
        <span className="gift-glow" />
      </button>
      {open && <Confetti />}
    </div>
  );
}

// ---------- scene 2: the cake ----------
// Candles: x position on the top tier, and whether it is a big number candle.
function candleLayout(age) {
  const digits = String(age).split('');
  const small = [62, 78, 162, 178];
  const nums = digits.map((d, i) => ({ x: 120 + (i - (digits.length - 1) / 2) * 34, digit: d }));
  return [...small.slice(0, 2).map((x) => ({ x })), ...nums, ...small.slice(2).map((x) => ({ x }))];
}

function Flame({ x, y }) {
  return (
    <g className="bday-flame" style={{ transformOrigin: `${x}px ${y}px` }}>
      <ellipse cx={x} cy={y - 9} rx="9" ry="14" fill="url(#flameGlow)" opacity="0.65" />
      <path d={`M${x} ${y - 20} C ${x + 7} ${y - 10}, ${x + 5} ${y}, ${x} ${y} C ${x - 5} ${y}, ${x - 7} ${y - 10}, ${x} ${y - 20} Z`} fill="#ffb02e" />
      <path d={`M${x} ${y - 12} C ${x + 3} ${y - 6}, ${x + 2} ${y}, ${x} ${y} C ${x - 2} ${y}, ${x - 3} ${y - 6}, ${x} ${y - 12} Z`} fill="#fff6c9" />
    </g>
  );
}

function Smoke({ x, y }) {
  return (
    <g className="bday-smoke">
      <path d={`M${x} ${y} q 6 -8 0 -16 q -6 -8 0 -16`} />
    </g>
  );
}

function Cake({ age, onDone }) {
  const layout = useMemo(() => candleLayout(age), [age]);
  const [flames, setFlames] = useState(() => layout.map(() => 'unlit'));
  const [stage, setStage] = useState('light'); // light | wish | blow | cheer | cut
  const [puff, setPuff] = useState(0);
  const [sliced, setSliced] = useState(false);
  const lit = flames.filter((f) => f === 'lit').length;

  const light = (i) => {
    if (stage !== 'light' || flames[i] !== 'unlit') return;
    const next = flames.map((f, j) => (j === i ? 'lit' : f));
    setFlames(next);
    sfx('light');
    if (next.every((f) => f === 'lit')) {
      setStage('wish');
      setTimeout(() => setStage('blow'), 3200);
    }
  };
  const lightAll = () => {
    setFlames(layout.map(() => 'lit'));
    sfx('light');
    setStage('wish');
    setTimeout(() => setStage('blow'), 3200);
  };
  // Each puff blows out a few flames, so it takes two or three tries, like a real cake.
  const blow = () => {
    if (stage !== 'blow') return;
    setPuff((n) => n + 1);
    sfx('blow');
    const litIdx = flames.map((f, i) => (f === 'lit' ? i : -1)).filter((i) => i >= 0);
    const out = new Set(litIdx.sort(() => Math.random() - 0.5).slice(0, Math.max(2, Math.ceil(litIdx.length / 2.5))));
    const next = flames.map((f, i) => (out.has(i) ? 'out' : f));
    setFlames(next);
    if (next.every((f) => f !== 'lit')) {
      setStage('cheer');
      setTimeout(() => sfx('birthday'), 350);
    }
  };
  const cut = () => {
    if (stage !== 'cheer' || sliced) return;
    setSliced(true);
    sfx('pop');
    setStage('cut');
  };

  const lang = useStore((st) => st.settings.factLang);
  const bn = lang === 'bn';
  const n = (v) => (bn ? bnNumber(v) : v);
  const hint = {
    light: bn ? 'প্রতিটা মোমবাতি ছুঁয়ে জ্বালাও' : 'Tap each candle to light it',
    wish: bn ? 'চোখ বন্ধ করো, একটা ইচ্ছে করো…' : 'Close your eyes and make a wish…',
    blow: bn ? 'এবার মোমবাতিগুলো নিভিয়ে দাও!' : 'Now blow out the candles!',
    cheer: bn ? 'শুভ জন্মদিন! কেকটা ছুঁয়ে একটা টুকরো কাটো' : 'Happy birthday! Tap the cake to cut a slice',
    cut: bn ? 'শুধু তোমার জন্য একটা টুকরো 🍰' : 'A slice just for you 🍰',
  }[stage];
  const TOP = 92; // top of the upper tier
  const glow = stage === 'light' ? lit / layout.length : stage === 'wish' || stage === 'blow' ? 1 : 0.15;
  const pearls = (x0, x1, y, r) => Array.from({ length: Math.floor((x1 - x0) / (r * 2.3)) + 1 }, (_, i) => <circle key={i} cx={x0 + i * r * 2.3} cy={y} r={r} fill="url(#pearl)" />);
  // Sugar roses: a spiral of petals in rose and cream, made like a pâtissier pipes them.
  const rose = (x, y, s, c = '#c95b7e') => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="10" fill={c} />
      <path d="M-7,2 a7,7 0 0 1 12,-6 a5,5 0 0 1 -6,9 a3,3 0 0 1 2,-6" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle r="10" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
    </g>
  );
  const leaf = (x, y, rot) => <path d="M0,0 q8,-6 16,0 q-8,6 -16,0z" transform={`translate(${x} ${y}) rotate(${rot})`} fill="#7da46a" />;

  return (
    <div className={`bday-scene bday-cake-scene is-${stage}${stage === 'wish' ? ' is-wishing' : ''}`}>
      <p className={`flower-eyebrow${bn ? ' bn' : ''}`}>{bn ? `${bnNumber(age)} বছরের জন্মদিনে` : `For your ${ordinal(age)} birthday`}</p>
      <h2 className="bday-title">{bn ? 'শুভ জন্মদিন, আসমা' : 'Happy birthday, Asma'}</h2>
      <p key={stage} className={`bday-hint${bn ? ' bn' : ''}`}>
        {hint}
        {stage === 'light' && (
          <em className="lily-count">
            {' '}
            {n(lit)} / {n(layout.length)}
          </em>
        )}
      </p>
      <div className={`bday-cake${puff ? ' is-puffed' : ''}`} key={`puff${puff}`}>
        <svg viewBox="0 -10 240 256" role="img" aria-label="Birthday cake" onClick={cut}>
          <defs>
            <radialGradient id="flameGlow">
              <stop offset="0" stopColor="#fff3b0" />
              <stop offset="1" stopColor="#ffb02e" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="candleLight">
              <stop offset="0" stopColor="#ffd59a" stopOpacity="0.55" />
              <stop offset="0.5" stopColor="#ffb27a" stopOpacity="0.16" />
              <stop offset="1" stopColor="#ffb27a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="tierA" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#c97e98" />
              <stop offset="0.35" stopColor="#eab0c3" />
              <stop offset="0.7" stopColor="#e19db4" />
              <stop offset="1" stopColor="#b86e89" />
            </linearGradient>
            <linearGradient id="tierB" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#e5cdb6" />
              <stop offset="0.35" stopColor="#fbf0e4" />
              <stop offset="0.7" stopColor="#f4e3d1" />
              <stop offset="1" stopColor="#d9bea4" />
            </linearGradient>
            <linearGradient id="cakeGold" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#fbe7bd" />
              <stop offset="0.5" stopColor="#d9a55c" />
              <stop offset="1" stopColor="#f2cf8f" />
            </linearGradient>
            <linearGradient id="cakeGoldH" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#b9853f" />
              <stop offset="0.4" stopColor="#f8dfab" />
              <stop offset="1" stopColor="#b9853f" />
            </linearGradient>
            <radialGradient id="pearl" cx="0.35" cy="0.35" r="0.7">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#e9d8cc" />
            </radialGradient>
          </defs>
          {/* candlelight warms the velvet around the cake */}
          <circle cx="120" cy="80" r="150" fill="url(#candleLight)" className="cake-light" style={{ opacity: glow }} />
          {/* gold cake stand */}
          <ellipse cx="120" cy="240" rx="44" ry="6" fill="url(#cakeGoldH)" />
          <path d="M108,216 C110,226 104,232 100,238 L140,238 C136,232 130,226 132,216 Z" fill="url(#cakeGoldH)" />
          <ellipse cx="120" cy="214" rx="110" ry="10" fill="url(#cakeGoldH)" />
          <ellipse cx="120" cy="211" rx="104" ry="7" fill="#f6e2bb" opacity="0.6" />
          {/* bottom tier: dusty rose, a cream drip, a gold ribbon and a row of pearls */}
          <rect x="30" y="142" width="180" height="68" rx="10" fill="url(#tierA)" />
          <path d="M30 156 q0 -14 14 -14 h152 q14 0 14 14 v6 q-8 0 -10 10 q-3 10 -9 0 q-4 -10 -12 -2 q-6 14 -12 2 q-5 -10 -13 0 q-6 12 -13 0 q-5 -9 -13 1 q-6 12 -12 0 q-5 -10 -13 -1 q-7 13 -13 0 q-4 -9 -12 0 q-6 12 -12 1 q-5 -10 -14 -2 z" fill="#fbf0e4" />
          <rect x="30" y="186" width="180" height="5" fill="url(#cakeGold)" />
          {pearls(36, 206, 207, 3)}
          {/* top tier: cream, with a gold drip and pearls */}
          <rect x="58" y={TOP} width="124" height="54" rx="10" fill="url(#tierB)" />
          <path d={`M58 ${TOP + 12} q0 -12 12 -12 h100 q12 0 12 12 v4 q-7 0 -9 8 q-3 8 -8 0 q-4 -8 -10 -1 q-5 11 -10 1 q-4 -8 -11 0 q-5 10 -11 0 q-4 -7 -11 1 q-5 10 -10 0 q-4 -8 -11 -1 q-6 10 -11 0 q-3 -6 -10 -2 z`} fill="url(#cakeGold)" />
          {pearls(63, 178, TOP + 52, 2.4)}
          {/* a cascade of sugar roses down the side */}
          {leaf(160, TOP + 26, -20)}
          {leaf(46, 168, 200)}
          {rose(166, TOP + 20, 0.9)}
          {rose(176, TOP + 34, 0.7, '#f3d6c4')}
          {rose(190, 152, 0.8, '#e7a3ba')}
          {rose(52, 162, 0.85)}
          {rose(40, 176, 0.65, '#f3d6c4')}
          {/* candles */}
          {layout.map((c, i) => {
            const state = flames[i];
            const big = !!c.digit;
            const top = big ? TOP - 44 : TOP - 34;
            return (
              <g key={i} className={`bday-candle${state === 'unlit' && stage === 'light' ? ' is-ready' : ''}`} onClick={(e) => (e.stopPropagation(), light(i))}>
                {big ? (
                  <text x={c.x} y={TOP + 2} textAnchor="middle" className="bday-number" fill="url(#cakeGold)">
                    {c.digit}
                  </text>
                ) : (
                  <>
                    <rect x={c.x - 3} y={top} width="6" height={TOP - top + 2} rx="2" fill="#fbf0e4" />
                    {[0, 1, 2, 3].map((k) => (
                      <rect key={k} x={c.x - 3} y={top + 4 + k * 8} width="6" height="2" fill="#d9a55c" transform="skewY(-20)" style={{ transformOrigin: `${c.x}px ${top + 5 + k * 8}px` }} />
                    ))}
                  </>
                )}
                <line x1={c.x} y1={top} x2={c.x} y2={top - 6} stroke="#3a2a22" strokeWidth="1.4" strokeLinecap="round" />
                {state === 'lit' && <Flame x={c.x} y={top - 5} />}
                {state === 'out' && <Smoke x={c.x} y={top - 8} />}
                {/* generous invisible tap area */}
                <rect x={c.x - 16} y={top - 34} width="32" height={TOP - top + 40} fill="transparent" />
              </g>
            );
          })}
          {/* the cut slice slides out onto the stand */}
          {sliced && (
            <g className="bday-slice">
              <path d="M184 200 l40 -14 v22 l-40 10 z" fill="#e19db4" />
              <path d="M184 206 l40 -12" stroke="#fbf0e4" strokeWidth="3" />
              <path d="M184 200 l40 -14 l-6 -6 l-40 14 z" fill="#fbf0e4" />
              <path d="M184 218 l40 -10" stroke="#d9a55c" strokeWidth="1.5" />
            </g>
          )}
        </svg>
      </div>
      <div className="flower-actions cake-actions">
        {stage === 'light' && (
          <button className="link-btn bday-skip" onClick={lightAll}>
            {bn ? 'সবগুলো জ্বালাও ✨' : 'Light them all ✨'}
          </button>
        )}
        {stage === 'blow' && (
          <button className="btn-love bday-blow" onClick={blow}>
            {bn ? 'ফুঁ দাও! 💨' : 'Blow! 💨'}
          </button>
        )}
        {(stage === 'cheer' || stage === 'cut') && (
          <>
            <Confetti key="cheer" count={44} colors={GOLD_COLORS} />
            <button className="btn-love" onClick={onDone}>
              {bn ? 'ইচ্ছের বয়াম খোলো ✨' : 'Open your wish jar ✨'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- scene 3: the wish jar ----------
function WishJar({ age, onDone }) {
  const wishes = useMemo(() => wishesFor(age), [age]);
  const [shown, setShown] = useState(0);
  const left = wishes.length - shown;
  const stars = useMemo(() => Array.from({ length: 14 }, () => ({ x: rand(14, 82), y: rand(30, 86), r: rand(-30, 30), s: rand(0.8, 1.2) })), []);
  const pop = () => {
    if (!left) return;
    setShown((n) => n + 1);
    sfx('chime');
  };
  return (
    <div className="bday-scene">
      <p className="bday-hint">
        {shown === 0 ? `${wishes.length} wishes for your ${ordinal(age)} — tap the jar ⭐` : left ? 'Tap the jar for another wish ⭐' : 'Every wish is yours 💖'}
      </p>
      <button className={`bday-jar${left ? '' : ' is-empty'}`} onClick={pop} aria-label="Take a wish from the jar">
        <span className="jar-lid" />
        <span className="jar-glass">
          {stars.slice(0, Math.min(stars.length, left)).map((st, i) => (
            <i key={i} style={{ left: `${st.x}%`, top: `${st.y}%`, transform: `rotate(${st.r}deg) scale(${st.s})` }}>
              ⭐
            </i>
          ))}
        </span>
      </button>
      {shown > 0 && (
        <div key={shown} className="bday-wish">
          <span className="bday-wish-num">
            {shown} / {wishes.length}
          </span>
          <p>{wishes[shown - 1]}</p>
        </div>
      )}
      <button className="btn-love" onClick={onDone}>
        {left ? 'Read my letter 💌' : 'Now, my letter 💌'}
      </button>
    </div>
  );
}

// ---------- scene 4: the letter ----------
function Letter({ status, onCelebrate }) {
  const { age, date } = status;
  const letter = letterFor(age);
  const born = new Date(BIRTHDAY.year, BIRTHDAY.month, BIRTHDAY.day);
  const daysOfYou = Math.round((date - born) / DAY);
  const married = loveStatus(date).days;
  return (
    <div className="bday-scene bday-letter-scene">
      <p className="love-kicker">For my Asma 💖</p>
      <h2 className="bday-title">Happy {ordinal(age)} Birthday!</h2>
      <p className="love-date">{formatDate(date)}</p>
      <Counters
        items={[
          [age, 'beautiful years'],
          [daysOfYou.toLocaleString(), 'days of you'],
          [married.toLocaleString(), married === 1 ? 'day as my wife' : 'days as my wife'],
        ]}
      />
      <div className="love-letter bday-letter">
        <p>My dearest Asma,</p>
        {letter.en.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p className="love-bn">{letter.bn}</p>
        <p className="love-sign">
          Happy birthday, my love 🎂
          <br />
          Forever yours, Saimun 💍
        </p>
      </div>
      <button className="btn-love" onClick={onCelebrate}>
        Celebrate with the fish 🎉
      </button>
    </div>
  );
}

// ---------- before the day: a sealed envelope and a live countdown ----------
function Envelope({ status, onClose }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, status.date - now);
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / 3.6e6);
  const m = Math.floor((ms % 3.6e6) / 6e4);
  const s = Math.floor((ms % 6e4) / 1000);
  return (
    <div className="bday-scene">
      <div className="bday-envelope" aria-hidden="true">
        <span className="env-flap" />
        <span className="env-seal">💌</span>
      </div>
      <h2 className="bday-title">Something special is waiting…</h2>
      <p className="bday-hint">Come back on {formatDate(status.date)} for your birthday surprise, Asma 🎂</p>
      <Counters
        items={[
          [d, d === 1 ? 'day' : 'days'],
          [h, 'hours'],
          [`${m}:${String(s).padStart(2, '0')}`, 'min : sec'],
        ]}
      />
      <p className="love-bn">আর মাত্র {bnNumber(status.daysLeft)} দিন! 💖</p>
      <EnvelopeFlowers />
      <button className="btn-love" onClick={onClose}>
        I&apos;ll wait 💕
      </button>
    </div>
  );
}

// While she waits for her birthday, the card still gives her today's flowers.
function EnvelopeFlowers() {
  const lang = useStore((s) => s.settings.factLang);
  const day = flowerForDay(new Date());
  return (
    <div className="envelope-flowers">
      <p className="love-kicker">{lang === 'bn' ? 'অপেক্ষার মাঝে আজকের ফুল 💐' : "Today's flowers while you wait 💐"}</p>
      <FlowerPair day={day} lang={lang} compact />
    </div>
  );
}

function BirthdayCard({ status, onClose }) {
  const [step, setStep] = useState('gift'); // gift | bouquet | cake | jar | letter
  const card = useRef(null);
  useEffect(() => {
    // Newer browsers return a Promise from scrollTo, so never hand it back to React.
    card.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, [step]);
  const today = status.phase === 'today';
  const celebrate = () => {
    celebrateBirthday(status.age);
    onClose();
  };
  const steps = ['gift', 'bouquet', 'cake', 'jar', 'letter'];
  return (
    <div className="love-overlay bday-overlay" role="dialog" aria-modal="true" aria-label="Birthday surprise" onClick={onClose}>
      <FloatingHearts icons={PARTY_ICONS} />
      <div ref={card} className="love-card bday-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        {today && (
          <div className="bday-steps" aria-hidden="true">
            {steps.map((s, i) => (
              <i key={s} className={steps.indexOf(step) >= i ? 'is-on' : ''} />
            ))}
          </div>
        )}
        <div key={today ? step : 'wait'} className="bday-step">
          {!today && <Envelope status={status} onClose={onClose} />}
          {today && step === 'gift' && <Gift onOpened={() => setStep('bouquet')} />}
          {today && step === 'bouquet' && <Bouquet age={status.age} onDone={() => setStep('cake')} />}
          {today && step === 'cake' && <Cake age={status.age} onDone={() => setStep('jar')} />}
          {today && step === 'jar' && <WishJar age={status.age} onDone={() => setStep('letter')} />}
          {today && step === 'letter' && <Letter status={status} onCelebrate={celebrate} />}
        </div>
        {today && step !== 'gift' && (
          <button className="link-btn bday-back" onClick={() => setStep(steps[steps.indexOf(step) - 1])}>
            ← Back
          </button>
        )}
      </div>
    </div>
  );
}

// Saimun's birthday (31 January): just a countdown chip through January, so Asma never forgets.
export function HusbandCountdown() {
  const status = husbandBirthdayStatus();
  if (status.phase === 'off') return null;
  const today = status.phase === 'today';
  const days = `${status.daysLeft} day${status.daysLeft === 1 ? '' : 's'}`;
  const tap = () => {
    sfx('chime');
    if (today) toast(`Today is Saimun's ${ordinal(status.age)} birthday! Give him a big hug 🤗`, '🎉', 5000);
    else toast(`Saimun's birthday is in ${days} (31 January) 🎁`, '🎈', 4000);
  };
  return (
    <button className={`btn-birthday is-husband${today ? ' is-today' : ''}`} onClick={tap} aria-label={today ? "Today is Saimun's birthday" : `${days} until Saimun's birthday`}>
      <span className="btn-birthday-icon">{today ? '🎉' : '🎈'}</span>
      <span>{today ? "Saimun's Birthday!" : `Saimun · ${days}`}</span>
    </button>
  );
}

// 🎂 Countdown chip through December, a glowing party button on 23 December, hidden the rest of the year.
export default function BirthdayButton() {
  const [step, setStep] = useState(null); // null | 'lock' | 'card'
  const status = birthdayStatus();
  if (status.phase === 'off') return null;
  const today = status.phase === 'today';
  const close = () => setStep(null);
  return (
    <>
      <button
        className={`btn-birthday${today ? ' is-today' : ''}`}
        onClick={() => setStep('lock')}
        aria-label={today ? "Asma's birthday surprise" : `${status.daysLeft} days until Asma's birthday`}
      >
        <span className="btn-birthday-icon">🎂</span>
        <span>{today ? 'Happy Birthday!' : `${status.daysLeft} day${status.daysLeft === 1 ? '' : 's'}`}</span>
      </button>
      {step === 'lock' && (
        <SecretPrompt
          icon="🎁"
          title={today ? 'A birthday secret for Asma' : 'A secret is getting ready…'}
          className="bday-lock"
          onUnlock={() => setStep('card')}
          onClose={close}
        />
      )}
      {step === 'card' && <BirthdayCard status={status} onClose={close} />}
    </>
  );
}
