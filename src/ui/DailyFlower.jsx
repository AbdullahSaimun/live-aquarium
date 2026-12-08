import { useState } from 'react';
import { useStore, sfx, toast } from '../state/store';
import { flowerForDay, keepFlowers, markSeen, readVase, dayKey } from '../data/flowers';
import { formatDate } from '../data/love';
import { FloatingHearts, SecretPrompt } from './Anniversary';
import { FlowerStage } from './flowers/Painted';
import FlowerVase from './FlowerVase';

const FLOWER_ICONS = ['🌸', '💐', '🌷', '💗', '🌺', '✨'];

/** Today's two flowers, side by side, with their names, meanings and Saimun's note. */
export function FlowerPair({ day, lang, compact = false }) {
  const bn = lang === 'bn';
  const other = day.flower;
  const otherIsLily = !!other.shape; // on her birthday, both are lilies
  return (
    <div className={`flower-pair${compact ? ' is-compact' : ''}`}>
      <figure className="flower-figure">
        <FlowerStage kind="lily" def={day.lily} lang={lang} />
        <figcaption>
          <strong>{bn ? day.lily.bn : day.lily.en}</strong>
          <span>{bn ? day.lily.meaning.bn : day.lily.meaning.en}</span>
        </figcaption>
      </figure>
      <figure className="flower-figure">
        <FlowerStage kind={otherIsLily ? 'lily' : 'flower'} def={other} delay={500} lang={lang} />
        <figcaption>
          <strong>{bn ? other.bn : other.en}</strong>
          <span>{bn ? other.meaning.bn : other.meaning.en}</span>
        </figcaption>
      </figure>
    </div>
  );
}

function FlowerCard({ onClose }) {
  const lang = useStore((s) => s.settings.factLang);
  const [today] = useState(() => new Date());
  const day = flowerForDay(today);
  const [kept, setKept] = useState(() => readVase().entries.some((e) => e.date === day.key));
  const [vase, setVase] = useState(false);
  const bn = lang === 'bn';
  const keep = () => {
    if (keepFlowers(day)) {
      sfx('treasure');
      toast(bn ? 'আজকের ফুল ফুলদানিতে রাখা হলো 🏺' : "Today's flowers are in your vase 🏺", '💐', 3200, bn ? 'bn' : '');
    }
    setKept(true);
  };
  if (vase) return <FlowerVase lang={lang} onClose={() => setVase(false)} />;
  return (
    <div className="love-overlay flower-overlay" role="dialog" aria-modal="true" aria-label="Today's flowers" onClick={onClose}>
      <FloatingHearts icons={FLOWER_ICONS} />
      <div className="love-card flower-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <p className="love-kicker">{bn ? 'আসমার জন্য আজকের ফুল 💐' : "Today's flowers for Asma 💐"}</p>
        <p className="love-date">{formatDate(today)}</p>
        <FlowerPair day={day} lang={lang} />
        <p className={`flower-note${bn ? ' bn' : ''}`}>“{bn ? day.note.bn : day.note.en}”</p>
        <p className="flower-hint">{bn ? 'পাপড়ি ছুঁয়ে দেখো, পানি দাও, গন্ধ নাও 🌸' : 'Touch a petal, water them, smell them 🌸'}</p>
        <div className="flower-actions">
          <button className="btn-love" onClick={keep} disabled={kept}>
            {kept ? (bn ? 'ফুলদানিতে আছে ✓' : 'In your vase ✓') : bn ? 'ফুলদানিতে রাখো 🏺' : 'Put in my vase 🏺'}
          </button>
          <button className="link-btn" onClick={() => setVase(true)}>
            {bn ? 'আমার ফুলদানি' : 'My vase'} 🏺
          </button>
        </div>
      </div>
    </div>
  );
}

// 💐 A flower for Asma every day: a button by the love cards that glows until today's flowers are seen.
export default function DailyFlowerButton() {
  const [step, setStep] = useState(null); // null | 'lock' | 'card'
  const [seen, setSeen] = useState(() => readVase().seen === dayKey());
  const close = () => setStep(null);
  return (
    <>
      <button
        className={`btn-flower${seen ? '' : ' is-new'}`}
        onClick={() => setStep('lock')}
        aria-label="Today's flowers for Asma"
        title="Today's flowers"
      >
        💐
      </button>
      {step === 'lock' && (
        <SecretPrompt
          icon="💐"
          title="Flowers for Asma"
          className="flower-lock"
          onUnlock={() => {
            markSeen();
            setSeen(true);
            setStep('card');
          }}
          onClose={close}
        />
      )}
      {step === 'card' && <FlowerCard onClose={close} />}
    </>
  );
}
