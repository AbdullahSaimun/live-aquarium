import { useState } from 'react';
import { readVase, lilyById, flowerById, fromKey, flowerForDay, BOUQUET, BOUQUET_EXTRAS } from '../data/flowers';
import { formatDate } from '../data/love';
import { bnNumber } from '../data/birthday';
import { FlowerHead, LilyHead } from './flowers/Painted';
import { FlowerPair } from './DailyFlower';
import { FloatingHearts } from './Anniversary';

const FLOWER_ICONS = ['🌸', '✨', '🌷', '✨'];

// A small picture of one flower (lily or other) for the vase and the cards.
function Mini({ def, size = 56 }) {
  const isLily = !!def.shape;
  return (
    <svg viewBox="-70 -80 140 140" width={size} height={size} aria-hidden="true" className="flower-mini is-open">
      {isLily ? <LilyHead lily={def} /> : <FlowerHead flower={def} />}
    </svg>
  );
}

// The glass vase with the most recent flowers standing in it.
function Vase({ entries }) {
  const recent = entries.slice(-7).flatMap((e) => [lilyById(e.lily), flowerById(e.flower)]).slice(-9);
  return (
    <svg viewBox="-150 -170 300 300" className="vase-svg is-open" aria-hidden="true">
      {recent.map((def, i) => {
        const n = recent.length;
        const a = n > 1 ? -0.7 + (1.4 * i) / (n - 1) : 0;
        const x = Math.sin(a) * 95;
        const y = -Math.cos(a) * 110 - 10;
        return (
          <g key={i}>
            <path d={`M${x * 0.15},40 Q${x * 0.4},${y * 0.4} ${x},${y}`} stroke="#4f9a3c" strokeWidth="3" fill="none" />
            <g transform={`translate(${x} ${y}) scale(0.42) rotate(${(a * 180) / Math.PI})`}>{def.shape ? <LilyHead lily={def} /> : <FlowerHead flower={def} />}</g>
          </g>
        );
      })}
      {/* glass vase: a soft bulb with a narrow neck and a highlight */}
      <path d="M-34,10 C-36,30 -70,50 -66,90 C-62,120 62,120 66,90 C70,50 36,30 34,10 Z" fill="rgba(170,225,255,0.35)" stroke="rgba(255,255,255,0.85)" strokeWidth="2.5" />
      <path d="M-58,90 C-56,110 56,110 58,90 C50,70 -50,70 -58,90Z" fill="rgba(120,200,255,0.35)" />
      <path d="M-48,52 C-56,66 -56,82 -50,96" stroke="rgba(255,255,255,0.8)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="0" cy="10" rx="35" ry="5" fill="rgba(255,255,255,0.6)" />
    </svg>
  );
}

// Every flower Asma has kept: the vase of recent ones, then a grid of pressed-flower cards.
export default function FlowerVase({ lang, onClose }) {
  const [vase] = useState(readVase);
  const [open, setOpen] = useState(null); // an entry (or bouquet) to show big again
  const bn = lang === 'bn';
  const entries = vase.entries;
  const lilyKinds = new Set(entries.map((e) => e.lily)).size;
  const total = entries.length * 2 + vase.bouquets.length * (BOUQUET.length + BOUQUET_EXTRAS.length);
  const items = [
    ...vase.bouquets.map((b) => ({ ...b, bouquet: true })),
    ...entries,
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="love-overlay flower-overlay" role="dialog" aria-modal="true" aria-label="My flower vase" onClick={onClose}>
      <FloatingHearts icons={FLOWER_ICONS} />
      <div className="love-card flower-card vase-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={open ? () => setOpen(null) : onClose} aria-label="Close">
          ✕
        </button>
        {open ? (
          <>
            <header className="flower-head">
              <p className="flower-eyebrow">{formatDate(fromKey(open.date))}</p>
            </header>
            {open.bouquet ? (
              <div className="vase-bouquet">
                {BOUQUET.map((l) => (
                  <Mini key={l.id} def={l} size={64} />
                ))}
                {[BOUQUET_EXTRAS[0], BOUQUET_EXTRAS[2], BOUQUET_EXTRAS[6], BOUQUET_EXTRAS[7]].map((f, i) => (
                  <Mini key={`x${i}`} def={f} size={52} />
                ))}
                <p className={bn ? 'bn' : ''}>{bn ? `${bnNumber(open.age)} বছরের জন্মদিনের লিলির তোড়া 🎂` : `Your ${open.age}th birthday lily bouquet 🎂`}</p>
              </div>
            ) : (
              <FlowerPair day={{ ...flowerForDay(fromKey(open.date)), lily: lilyById(open.lily), flower: flowerById(open.flower) }} lang={lang} gallery />
            )}
            <button className="link-btn" onClick={() => setOpen(null)}>
              ← {bn ? 'ফুলদানি' : 'Back to the vase'}
            </button>
          </>
        ) : (
          <>
            <header className="flower-head">
              <p className={`flower-eyebrow${bn ? ' bn' : ''}`}>{bn ? 'আসমার সংগ্রহ' : "Asma's collection"}</p>
              <h2 className={`flower-title${bn ? ' bn' : ''}`}>{bn ? 'আমার ফুলদানি' : 'My flower vase'}</h2>
            </header>
            <Vase entries={entries} />
            {!entries.length && <p className="flower-hint">{bn ? 'এখনো কোনো ফুল নেই। আজকের ফুল রাখো!' : 'No flowers yet. Keep today’s flowers!'}</p>}
            <p className="vase-stats">
              {bn ? `${bnNumber(total)}টি ফুল · ${bnNumber(lilyKinds)} রকমের লিলি` : `${total} flowers · ${lilyKinds} kind${lilyKinds === 1 ? '' : 's'} of lilies`}
            </p>
            <div className="vase-grid">
              {items.map((e) => (
                <button key={`${e.date}${e.bouquet ? 'b' : ''}`} className={`vase-item${e.bouquet ? ' is-bouquet' : ''}`} onClick={() => setOpen(e)}>
                  <span className="vase-minis">
                    {e.bouquet ? (
                      <>
                        <Mini def={BOUQUET[0]} size={40} />
                        <Mini def={BOUQUET[2]} size={40} />
                      </>
                    ) : (
                      <>
                        <Mini def={lilyById(e.lily)} size={40} />
                        <Mini def={flowerById(e.flower)} size={40} />
                      </>
                    )}
                  </span>
                  <small>{fromKey(e.date).toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short' })}</small>
                  <small className="vase-name">{e.bouquet ? '🎂' : bn ? lilyById(e.lily).bn : lilyById(e.lily).en}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

