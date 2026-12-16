import { useState } from 'react';
import { useStore, sfx, toast } from '../state/store';
import { flowerForDay, keepFlowers, markSeen, readVase, dayKey } from '../data/flowers';
import { formatDate } from '../data/love';
import { FloatingHearts, SecretPrompt } from './Anniversary';
import { FlowerStage } from './flowers/Painted';
import FlowerVase from './FlowerVase';

const FLOWER_ICONS = ['🌸', '✨', '🌷', '✨'];

/** Today's two flowers, side by side, with their names, meanings and Saimun's note. */
export function FlowerPair({ day, lang, compact = false, gallery = false }) {
  const bn = lang === 'bn';
  const other = day.flower;
  const otherIsLily = !!other.shape; // on her birthday, both are lilies
  const tag = (def, isLily) => (
    <figcaption className={bn ? 'bn' : ''}>
      {gallery && <em className="flower-kind">{isLily ? (bn ? 'লিলি' : 'Lily') : bn ? 'সঙ্গী ফুল' : 'Companion'}</em>}
      <strong>{bn ? def.bn : def.en}</strong>
      <span>{bn ? def.meaning.bn : def.meaning.en}</span>
    </figcaption>
  );
  return (
    <div className={`flower-pair${compact ? ' is-compact' : ''}${gallery ? ' is-gallery' : ''}`}>
      <figure className="flower-figure">
        <FlowerStage kind="lily" def={day.lily} lang={lang} gallery={gallery} />
        {tag(day.lily, true)}
      </figure>
      <figure className="flower-figure">
        <FlowerStage kind={otherIsLily ? 'lily' : 'flower'} def={other} delay={500} lang={lang} gallery={gallery} />
        {tag(other, otherIsLily)}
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
        <header className="flower-head">
          <p className="flower-eyebrow">{formatDate(today)}</p>
          <h2 className={`flower-title${bn ? ' bn' : ''}`}>{bn ? 'আসমার জন্য আজকের ফুল' : "Today's flowers for Asma"}</h2>
        </header>
        <FlowerPair day={day} lang={lang} gallery />
        <blockquote className={`flower-note${bn ? ' bn' : ''}`}>
          <p>{bn ? day.note.bn : day.note.en}</p>
          <cite>— Saimun</cite>
        </blockquote>
        <p className="flower-hint">{bn ? 'পাপড়ি ছুঁয়ে দেখো · পানি দাও · গন্ধ নাও' : 'Touch a petal · water · smell'}</p>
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
