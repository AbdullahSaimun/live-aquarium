import { useEffect, useState } from 'react';
import { useStore, closeKeepsake, sfx } from '../state/store';
import { formatDate, spanLabel } from '../data/love';
import { bnNumber } from '../data/birthday';
import { bottleNoteFor, markBottleRead, bottlesFound, weekNumber, pearlStatus, pearlNoteFor, markPearlOpened } from '../data/keepsakes';
import { FloatingHearts, SecretPrompt, isUnlocked } from './Anniversary';

// The week's message in a bottle: a rolled note on velvet, unrolled when the card opens.
function BottleNote({ onClose, bn }) {
  const [today] = useState(() => new Date());
  const note = bottleNoteFor(today);
  const [count, setCount] = useState(bottlesFound);
  useEffect(() => {
    markBottleRead(today);
    setCount(bottlesFound());
    sfx('bubbles');
  }, [today]);
  return (
    <div className="love-overlay flower-overlay" role="dialog" aria-modal="true" aria-label="A message in a bottle" onClick={onClose}>
      <FloatingHearts icons={['🫧', '💌', '🫧', '✨']} />
      <div className="love-card flower-card keepsake-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <header className="flower-head">
          <p className="flower-eyebrow">{bn ? `সপ্তাহ ${bnNumber(weekNumber(today) + 1)} · ${formatDate(today)}` : `Week ${weekNumber(today) + 1} · ${formatDate(today)}`}</p>
          <h2 className={`flower-title${bn ? ' bn' : ''}`}>{bn ? 'বোতলে একটা চিঠি' : 'A message in a bottle'}</h2>
        </header>
        <div className="scroll-note" aria-hidden="true">
          <span className="scroll-roll" />
          <span className="scroll-roll is-end" />
        </div>
        <blockquote className={`flower-note keepsake-note${bn ? ' bn' : ''}`}>
          <p>{bn ? note.bn : note.en}</p>
          <cite>— Saimun</cite>
        </blockquote>
        <p className="flower-hint">
          {bn ? `🫧 এ পর্যন্ত ${bnNumber(count)}টা বোতল · পরের সপ্তাহে আরেকটা ভেসে আসবে` : `🫧 Bottles found: ${count} · another drifts down next week`}
        </p>
        <div className="flower-actions">
          <button className="btn-love" onClick={onClose}>
            {bn ? 'ভালোবাসি 💕' : 'Love you too 💕'}
          </button>
        </div>
      </div>
    </div>
  );
}

// The month's love pearl, opened on the 29th.
function PearlNote({ onClose, bn }) {
  const [status] = useState(() => pearlStatus());
  const note = pearlNoteFor(status.months);
  useEffect(() => {
    markPearlOpened(status.months);
    sfx('pearl');
  }, [status.months]);
  return (
    <div className="love-overlay flower-overlay" role="dialog" aria-modal="true" aria-label="Our love pearl" onClick={onClose}>
      <FloatingHearts icons={['🦪', '✨', '💗', '✨']} />
      <div className="love-card flower-card keepsake-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <header className="flower-head">
          <p className="flower-eyebrow">{bn ? `${bnNumber(status.months)} মাস একসাথে` : `${spanLabel(status.months)} together`}</p>
          <h2 className={`flower-title${bn ? ' bn' : ''}`}>{bn ? 'আমাদের ভালোবাসার মুক্তা' : 'Our love pearl'}</h2>
        </header>
        <div className="keepsake-pearl" aria-hidden="true" />
        <blockquote className={`flower-note keepsake-note${bn ? ' bn' : ''}`}>
          <p>{bn ? note.bn : note.en}</p>
          <cite>— Saimun</cite>
        </blockquote>
        <p className="flower-hint">{bn ? 'ঝিনুকটা আবার নতুন মুক্তা গড়তে শুরু করেছে…' : 'The clam has already started growing the next one…'}</p>
        <div className="flower-actions">
          <button className="btn-love" onClick={onClose}>
            {bn ? 'ভালোবাসি 💕' : 'Love you too 💕'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Keepsake() {
  const kind = useStore((s) => s.keepsake);
  const bn = useStore((s) => s.settings.factLang) === 'bn';
  const [step, setStep] = useState('lock');
  useEffect(() => {
    if (kind) setStep(isUnlocked() ? 'note' : 'lock');
  }, [kind]);
  if (!kind) return null;
  if (step === 'lock')
    return (
      <SecretPrompt
        icon={kind === 'bottle' ? '🍾' : '🦪'}
        title={kind === 'bottle' ? 'A message in a bottle for Asma' : 'A love pearl for Asma'}
        onUnlock={() => setStep('note')}
        onClose={closeKeepsake}
      />
    );
  return kind === 'bottle' ? <BottleNote onClose={closeKeepsake} bn={bn} /> : <PearlNote onClose={closeKeepsake} bn={bn} />;
}
