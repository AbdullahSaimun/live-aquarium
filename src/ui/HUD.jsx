import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, feed, openPanel, selectFish, cycleTankTime, sfx, setSetting, toggleSubmarine, toggleLantern, stopFollow } from '../state/store';
import { world } from '../sim/world';
import { PHASE_ICON } from '../state/daylight';
import { MOODS } from '../data/species';
import FishIcon from './FishIcon';
import { AsmaButton } from './Asma';
import OceanToday from './OceanToday';

// "My fish": one small chip with a few faces; tapping it opens the full list of your fish.
function Roster() {
  const fish = useStore((s) => s.fish);
  const selectedId = useStore((s) => s.selectedId);
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  // A tap anywhere else folds the list away again.
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => {
      if (!(e.target instanceof Node) || !wrap.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);
  const sad = fish.some((f) => ['sad', 'hungry', 'weak', 'sick'].includes(f.mood));
  return (
    <div ref={wrap} className={`roster-wrap${open ? ' is-open' : ''}`}>
      <button
        className="myfish-chip"
        onClick={() => {
          setOpen(!open);
          sfx('plop');
        }}
        aria-expanded={open}
        aria-label={`My fish: ${fish.length}. ${open ? 'Close' : 'Open'} the list`}
        title="My fish"
      >
        <span className="myfish-faces" aria-hidden="true">
          {fish.slice(0, 3).map((f) => (
            <FishIcon key={f.id} fish={f} size={22} />
          ))}
        </span>
        <span className="myfish-count">{fish.length}</span>
        {sad && <span className="myfish-dot" aria-hidden="true" />}
      </button>
      {open && <RosterList fish={fish} selectedId={selectedId} close={() => setOpen(false)} />}
    </div>
  );
}

function RosterList({ fish, selectedId, close }) {
  return (
    <div className="roster" role="list" aria-label="Your fish">
      {fish.map((f) => (
        <button
          key={f.id}
          role="listitem"
          className={`roster-chip${f.id === selectedId ? ' is-active' : ''}`}
          onClick={() => {
            selectFish(f.id === selectedId ? null : f.id);
            close();
          }}
          title={`${f.name} is ${MOODS[f.mood]?.label.toLowerCase()}`}
        >
          <FishIcon fish={f} size={28} />
          <span className="roster-name">{f.name}</span>
          <span className="roster-mood">{MOODS[f.mood]?.emoji}</span>
        </button>
      ))}
    </div>
  );
}

// Sun, sunset or moon: shows the tank's time of day; tapping it steps to the next look.
function TimeBadge() {
  const phase = useStore((s) => s.daylight);
  const auto = useStore((s) => s.settings.tankTime === 'auto');
  return (
    <button
      className={`time-badge time-${phase}`}
      onClick={cycleTankTime}
      aria-label={`Tank time: ${phase}${auto ? ', following the clock' : ''}. Tap to change`}
      title={auto ? 'Following the clock. Tap to change' : 'Tap to change. Settings can follow the clock again'}
    >
      <span key={phase}>{PHASE_ICON[phase]}</span>
      {auto && <small>auto</small>}
    </button>
  );
}

const TUCK_KEY = 'my-little-ocean:rail-tucked';

function readTucked() {
  try {
    return window.localStorage.getItem(TUCK_KEY) === '1';
  } catch {
    return false;
  }
}

// The button rail: a slim glass column on the left edge. It can be tucked away so the whole tank shows;
// either way it tells the camera how much of the screen it covers (world.viewInset).
function Rail() {
  const panel = useStore((s) => s.panel);
  const flash = useStore((s) => s.stickerFlash);
  const subOn = useStore((s) => s.subDriving);
  const [tuckedPref, setTucked] = useState(readTucked);
  // Explore stays open while the submarine is out, so its button is at hand.
  const [moreState, setMore] = useState(false);
  const moreOpen = moreState || subOn;
  // The lantern is a night thing: it appears in Explore once the tank is dark.
  const dark = useStore((s) => s.daylight === 'night');
  const lanternOn = useStore((s) => s.lanternOn);
  const observe = useStore((s) => s.settings.observeMode);
  const followName = useStore((s) => s.fish.find((f) => f.id === s.followId)?.name);
  const tucked = tuckedPref || observe;
  const nav = useRef(null);

  useLayoutEffect(() => {
    const el = nav.current;
    // offsetLeft/offsetWidth ignore the tuck transform, so this is the rail's resting place.
    const measure = () => {
      world.viewInset = tucked || !el ? 0 : el.offsetLeft + el.offsetWidth + 6;
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (el) ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [tucked]);

  const tuck = (value) => {
    setTucked(value);
    sfx(value ? 'plop' : 'bubbles');
    try {
      window.localStorage.setItem(TUCK_KEY, value ? '1' : '0');
    } catch {
      // private mode: it just won't be remembered
    }
  };

  const round = (name, emoji, label, extra = '') => (
    <button
      className={`btn btn-round btn-${name}${panel === name ? ' is-on' : ''}${extra}`}
      onClick={() => openPanel(name)}
      aria-pressed={panel === name}
      aria-label={label}
      title={label}
    >
      <span className="btn-emoji">{emoji}</span>
      <span className="btn-label">{label}</span>
    </button>
  );

  return (
    <>
      <nav ref={nav} className={`actionbar${tucked ? ' is-tucked' : ''}`} aria-label="Actions" inert={tucked}>
        <button className="btn btn-feed" onClick={feed} aria-label="Feed the fish" title="Feed">
          <span className="btn-emoji">🍤</span>
          <span className="btn-label">Feed</span>
        </button>
        <AsmaButton />
        {/* Explore: the submarine, facts, stickers and memories wait behind one button. */}
        <button
          className={`btn btn-round btn-explore${moreOpen ? ' is-on' : ''}${flash ? ' is-new' : ''}`}
          onClick={() => {
            setMore(!moreOpen);
            sfx('plop');
          }}
          aria-expanded={moreOpen}
          aria-label={moreOpen ? 'Close Explore' : 'Explore: submarine, facts, stickers and memories'}
          title="Explore"
        >
          <span className="btn-emoji">{moreOpen ? '✕' : '🧭'}</span>
          <span className="btn-label">Explore</span>
        </button>
        {moreOpen && (
          <div className="rail-more">
            <button
              className={`btn btn-round btn-sub${subOn ? ' is-on' : ''}`}
              onClick={toggleSubmarine}
              aria-pressed={subOn}
              aria-label={subOn ? 'Send the submarine home' : 'Call the submarine'}
              title={subOn ? 'Send the submarine home' : 'Submarine'}
            >
              <span className="btn-emoji">🚢</span>
              <span className="btn-label">Sub</span>
            </button>
            {round('facts', '💡', 'Facts')}
            <Fragment key={flash || 0}>{round('stickers', '📖', 'Stickers', flash ? ' is-new' : '')}</Fragment>
            {round('memories', '🌈', 'Memories')}
            {dark && (
              <button
                className={`btn btn-round btn-lantern${lanternOn ? ' is-on' : ''}`}
                onClick={toggleLantern}
                aria-pressed={lanternOn}
                aria-label={lanternOn ? 'Put out the lantern' : 'Light a lantern for the fish'}
                title="Lantern"
              >
                <span className="btn-emoji">🏮</span>
                <span className="btn-label">Lantern</span>
              </button>
            )}
          </div>
        )}
        {round('settings', '⚙️', 'Settings')}
        <button className="rail-tuck" onClick={() => tuck(true)} aria-label="Hide the buttons to see the whole tank">
          <span aria-hidden="true">‹</span>
        </button>
      </nav>
      {observe && (
        <button className="observe-pill" onClick={() => setSetting('observeMode', false)} aria-label="Stop observing">
          👀 <span>Observing</span> <small>tap to exit</small>
        </button>
      )}
      {followName && !observe && (
        <button className="observe-pill follow-pill" onClick={stopFollow} aria-label="Stop following">
          🎥 <span>Following {followName}</span> <small>tap to stop</small>
        </button>
      )}
      {tucked && !observe && (
        <button className="rail-tab" onClick={() => tuck(false)} aria-label="Show the buttons">
          <span className="rail-tab-icon">🍤</span>
          <span aria-hidden="true">›</span>
        </button>
      )}
    </>
  );
}

// Pearls earned by playing; tapping the chip opens the decorations shop.
function PearlChip() {
  const pearls = useStore((s) => s.stats.pearls || 0);
  const flash = useStore((s) => s.pearlFlash);
  const panel = useStore((s) => s.panel);
  return (
    <button
      className={`pearl-chip${panel === 'decor' ? ' is-on' : ''}`}
      onClick={() => openPanel('decor')}
      aria-label={`${pearls} pearls. Open decorations`}
      title="Pearls: decorate your tank"
    >
      <span className="pearl-dot" aria-hidden="true" />
      <span className="pearl-count">{pearls}</span>
      {flash && (
        <span key={flash.id} className="pearl-plus" aria-hidden="true">
          +{flash.n}
        </span>
      )}
    </button>
  );
}

export default function HUD() {
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">🐠</span>
          <span className="brand-text">My Little Ocean</span>
        </div>
        <TimeBadge />
        <OceanToday />
        <button className="ocean-chip" onClick={() => openPanel('postcard')} aria-label="Take a postcard picture" title="Postcard">
          📷
        </button>
        <PearlChip />
        <Roster />
      </header>
      <Rail />
    </>
  );
}
