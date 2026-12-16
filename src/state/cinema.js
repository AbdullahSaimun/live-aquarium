// Shared timing for the camera's two "cinema" moments: the dive-in opening and the idle tour.

const DIVE_KEY = 'my-little-ocean:dive-day';
const today = () => new Date().toDateString();

function readDiveDay() {
  try {
    return window.localStorage.getItem(DIVE_KEY);
  } catch {
    return null;
  }
}

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once per day on the first launch: the view dives in from the surface. */
export const playDive = !reduced && readDiveDay() !== today();
if (playDive) {
  try {
    window.localStorage.setItem(DIVE_KEY, today());
  } catch {
    // private mode: it simply plays every launch
  }
}
export const DIVE_TIME = 3.4; // seconds

// The last moment anyone touched, clicked, scrolled or typed. After a long quiet spell the camera
// starts a slow tour of the reef; any input hands control straight back.
let lastInput = performance.now();
if (typeof window !== 'undefined') {
  const wake = () => {
    lastInput = performance.now();
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((e) => window.addEventListener(e, wake, { passive: true }));
}
export const quietFor = () => (performance.now() - lastInput) / 1000;
export const TOUR_AFTER = 90; // seconds of quiet before the tour begins
// For checking the tour from the browser console in development.
if (import.meta.env.DEV && typeof window !== 'undefined') window.__startTour = () => (lastInput = performance.now() - TOUR_AFTER * 1000 - 1000);
