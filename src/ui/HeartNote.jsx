import { useEffect, useState } from 'react';
import { useStore, closeHeartNote, sfx } from '../state/store';
import { heartNoteFor, markHeartFound, readHearts } from '../data/heartNotes';
import { formatDate } from '../data/love';
import { bnNumber } from '../data/birthday';
import { FloatingHearts, SecretPrompt, isUnlocked } from './Anniversary';

const HEART_ICONS = ['💗', '💖', '💕', '🌸', '✨'];

function Note({ onClose }) {
  const lang = useStore((s) => s.settings.factLang);
  const [today] = useState(() => new Date());
  const note = heartNoteFor(today);
  const [count, setCount] = useState(() => Object.keys(readHearts().found).length);
  useEffect(() => {
    setCount(markHeartFound());
    sfx('giggle');
  }, []);
  const bn = lang === 'bn';
  return (
    <div className="love-overlay heart-overlay" role="dialog" aria-modal="true" aria-label="A hidden love note" onClick={onClose}>
      <FloatingHearts icons={HEART_ICONS} />
      <div className="love-card heart-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <div className="heart-big" aria-hidden="true">
          💗
        </div>
        <p className="love-kicker">{bn ? 'তুমি আমার লুকানো মন খুঁজে পেয়েছ!' : 'You found my hidden heart!'}</p>
        <p className="love-date">{formatDate(today)}</p>
        <p className={`heart-note${bn ? ' bn' : ''}${note.special ? ' is-special' : ''}`}>{bn ? note.bn : note.en}</p>
        <p className="love-sign">— Saimun 💍</p>
        <p className="heart-count">{bn ? `💗 এ পর্যন্ত ${bnNumber(count)}টা মন খুঁজে পেয়েছ` : `💗 Hearts found so far: ${count}`}</p>
        <p className="flower-hint">{bn ? 'কাল আরেকটা লুকানো থাকবে…' : 'Another one will be hiding tomorrow…'}</p>
        <button className="btn-love" onClick={onClose}>
          {bn ? 'ভালোবাসি 💕' : 'Love you too 💕'}
        </button>
      </div>
    </div>
  );
}

// Opens when the day's hidden heart is tapped: the secret word first (unless already given this visit),
// then the note.
export default function HeartNote() {
  const open = useStore((s) => s.heartOpen);
  const [step, setStep] = useState('lock');
  useEffect(() => {
    if (open) setStep(isUnlocked() ? 'note' : 'lock');
  }, [open]);
  if (!open) return null;
  if (step === 'lock') return <SecretPrompt icon="💗" title="A hidden note for Asma" onUnlock={() => setStep('note')} onClose={closeHeartNote} />;
  return <Note onClose={closeHeartNote} />;
}
