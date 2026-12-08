import { useStore, closeLoveCoral } from '../state/store';
import { loveStatus, formatDate } from '../data/love';
import { bnNumber } from '../data/birthday';
import { FloatingHearts, Counters } from './Anniversary';

const ICONS = ['💞', '🪸', '🌸', '✨'];

// Tapping "our love coral": how long Asma and Saimun have been married, and when the next bloom opens.
export default function LoveCoralCard() {
  const open = useStore((s) => s.loveCoralOpen);
  const lang = useStore((s) => s.settings.factLang);
  if (!open) return null;
  const love = loveStatus();
  const bn = lang === 'bn';
  const n = (v) => (bn ? bnNumber(v) : v.toLocaleString());
  const blooms = love.months % 12;
  return (
    <div className="love-overlay coral-overlay" role="dialog" aria-modal="true" aria-label="Our love coral" onClick={closeLoveCoral}>
      <FloatingHearts icons={ICONS} />
      <div className="love-card coral-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="card-close" onClick={closeLoveCoral} aria-label="Close">
          ✕
        </button>
        <div className="heart-big" aria-hidden="true">
          🪸
        </div>
        <p className="love-kicker">{bn ? 'আমাদের ভালোবাসার প্রবাল 💞' : 'Our love coral 💞'}</p>
        <Counters
          items={[
            [n(love.months), bn ? 'মাস' : love.months === 1 ? 'month' : 'months'],
            [n(love.days), bn ? 'দিন একসাথে' : 'days together'],
            [n(love.toNext), bn ? 'দিন পর নতুন ফুল' : 'days to the next bloom'],
          ]}
        />
        <p className={`heart-note${bn ? ' bn' : ''}`}>
          {bn
            ? `প্রতি মাসের ২৯ তারিখে আমাদের প্রবালে একটা নতুন ফুল ফোটে। এখন ${bnNumber(blooms)}টা ফুল${love.years ? `, আর ${bnNumber(love.years)}টা সোনালি বছরের ফুল` : ''}।`
            : `Every month on the 29th, our coral grows a new bloom. It has ${blooms} bloom${blooms === 1 ? '' : 's'} now${love.years ? `, and ${love.years} golden year bloom${love.years === 1 ? '' : 's'}` : ''}.`}
        </p>
        <p className="love-date">
          {bn ? 'পরের ফুল' : 'Next bloom'}: {formatDate(love.next)}
        </p>
        <button className="btn-love" onClick={closeLoveCoral}>
          💞
        </button>
      </div>
    </div>
  );
}
