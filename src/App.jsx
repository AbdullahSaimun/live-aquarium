import { useEffect, useState } from 'react';
import Aquarium from './scene/Aquarium';
import HUD from './ui/HUD';
import FishLabels from './ui/FishLabels';
import { AsmaCard } from './ui/Asma';
import FishCard from './ui/FishCard';
import CreatureCard from './ui/CreatureCard';
import StickerBook from './ui/StickerBook';
import DecorPanel from './ui/DecorPanel';
import SubControls from './ui/SubControls';
import Postcard from './ui/Postcard';
import HeartNote from './ui/HeartNote';
import LoveCoralCard from './ui/LoveCoralCard';
import SonarTags from './ui/SonarTags';
import { setAmbient, unlockAmbient } from './audio/ambient';
import AnniversaryButton from './ui/Anniversary';
import BirthdayButton, { HusbandCountdown } from './ui/Birthday';
import DailyFlowerButton from './ui/DailyFlower';
import { FactPanel, SettingsPanel, MemoriesPanel, EmptyTank, WelcomeHint, Toasts } from './ui/Panels';
import { playDive } from './state/cinema';
import Moon from './ui/Moon';
import Keepsake from './ui/Keepsake';
import { firstVisitToday } from './data/keepsakes';
import { partOfDay } from './data/loveNotes';
import { world } from './sim/world';
import { useStore, tickStats, save, announceLosses, toast } from './state/store';

function useGameLoop() {
  useEffect(() => {
    announceLosses();
    let last = performance.now();
    let sinceSave = 0;
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(5, (now - last) / 1000);
      last = now;
      tickStats(dt);
      sinceSave += dt;
      if (sinceSave > 5) {
        sinceSave = 0;
        save();
      }
    }, 1000);
    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, []);
}

// True after `ms` without any touch, click, key or mouse move: the buttons then fade (see styles.css).
function useIdle(ms) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), ms);
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    wake();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

// A white camera flash over everything when the submarine takes a picture.
function PhotoFlash() {
  const n = useStore((s) => s.photoFlash || 0);
  return n ? <div key={n} className="photo-flash" aria-hidden="true" /> : null;
}

// The ocean soundscape follows the settings; browsers let it start only after the first tap.
function useAmbient() {
  const sounds = useStore((s) => s.settings.oceanSounds);
  const music = useStore((s) => s.settings.music);
  const volume = useStore((s) => s.settings.volume);
  useEffect(() => setAmbient({ sounds, music, volume }), [sounds, music, volume]);
  useEffect(() => {
    const unlock = () => unlockAmbient();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
}

// The first visit of each day: the fish come to the front to say hello (see fishBrain).
function useMorningHello() {
  useEffect(() => {
    if (!firstVisitToday()) return undefined;
    const wait = playDive ? 5 : 2;
    world.greeting.start = world.time + wait;
    world.greeting.end = world.time + wait + 8;
    const part = partOfDay(new Date().getHours());
    const hello = { morning: 'Good morning!', afternoon: 'Good afternoon!', evening: 'Good evening!', night: 'Hello, night owl!' }[part] || 'Hello!';
    const timer = setTimeout(() => toast(`${hello} Your fish came to say hello 🐠`, '👋', 4200), (wait + 2.5) * 1000);
    return () => clearTimeout(timer);
  }, []);
}

export default function App() {
  useGameLoop();
  useMorningHello();
  useAmbient();
  const panel = useStore((s) => s.panel);
  const daylight = useStore((s) => s.daylight);
  const lily = useStore((s) => s.settings.lilyTheme);
  const calmMode = useStore((s) => s.settings.calmMode);
  // Calm by default: the buttons fade after 6 quiet seconds (20 with the setting off).
  const calmUi = useStore((s) => s.settings.calmUi ?? true);
  const idle = useIdle(calmUi ? 6000 : 20000);
  return (
    <div className="app" data-theme={lily ? 'lily' : undefined} data-time={daylight} data-idle={idle && !panel ? '' : undefined}>
      {/* Water colour layers behind the 3D scene, cross-faded for sunset and night. */}
      <div className="sky sky-sunset" aria-hidden="true" />
      <div className="sky sky-night" aria-hidden="true" />
      <Moon />
      <Aquarium />
      <div className="aquarium-vignette" aria-hidden="true" />
      {/* The once-a-day dive: bright surface light and a rush of bubbles as the view sinks in. */}
      {playDive && !calmMode && (
        <div className="dive-veil" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 6) * 0.12}s`, '--s': `${8 + (i % 4) * 5}px` }} />
          ))}
        </div>
      )}
      <FishLabels />
      <HUD />
      <SubControls />
      <SonarTags />
      <PhotoFlash />
      <AsmaCard />
      <AnniversaryButton />
      <BirthdayButton />
      <HusbandCountdown />
      <DailyFlowerButton />
      <HeartNote />
      <Keepsake />
      <LoveCoralCard />
      <FishCard />
      <CreatureCard />
      {panel === 'stickers' && <StickerBook />}
      {panel === 'decor' && <DecorPanel />}
      {panel === 'postcard' && <Postcard />}
      {panel === 'facts' && <FactPanel />}
      {panel === 'settings' && <SettingsPanel />}
      {panel === 'memories' && <MemoriesPanel />}
      <EmptyTank />
      <Toasts />
      <WelcomeHint />
    </div>
  );
}
