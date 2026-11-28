import { useState } from 'react';

/** The grid's spacing, in px; a square is 5px, as on the loading screen. */
const CELL = 24;
const SQUARE = 5;
/** One square of the grid, for the mask that repeats it. */
const TILE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${CELL}' height='${CELL}'%3E%3Crect width='${SQUARE}' height='${SQUARE}'/%3E%3C/svg%3E")`;
/** Clear in the middle, where the card sits, and showing towards the edges. */
const VIGNETTE = 'radial-gradient(ellipse 60% 65% at 50% 50%, transparent 30%, #000 85%)';

interface Twinkle {
  left: number;
  top: number;
  delay: number;
  duration: number;
  accent: boolean;
}

/** Squares of the grid that light up now and then, picked once per visit. */
function pickTwinkles(): Twinkle[] {
  if (typeof window === 'undefined') return [];
  const cols = Math.ceil(window.innerWidth / CELL);
  const rows = Math.ceil(window.innerHeight / CELL);
  const count = Math.min(110, Math.round((cols * rows) / 18));
  return Array.from({ length: count }, () => ({
    left: Math.floor(Math.random() * cols) * CELL,
    top: Math.floor(Math.random() * rows) * CELL,
    delay: Math.random() * 7,
    duration: 3 + Math.random() * 4,
    accent: Math.random() < 0.08,
  }));
}

/**
 * The page behind admin sign-in: the console's loading-screen squares as a faint grid over the
 * whole page, fading out around the middle, with a few squares slowly lighting up (now and then
 * one in orange). Decoration only; still for reduced motion.
 */
export function SquareField() {
  const [twinkles] = useState(pickTwinkles);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{ maskImage: VIGNETTE, WebkitMaskImage: VIGNETTE }}
    >
      <div
        className="absolute inset-0 bg-foreground opacity-[0.09]"
        style={{
          maskImage: TILE,
          WebkitMaskImage: TILE,
          maskSize: `${CELL}px ${CELL}px`,
          WebkitMaskSize: `${CELL}px ${CELL}px`,
        }}
      />
      {twinkles.map((square, index) => (
        <span
          key={index}
          className={`square-twinkle absolute ${square.accent ? 'bg-(--accent)' : 'bg-foreground'}`}
          style={{
            left: square.left,
            top: square.top,
            width: SQUARE,
            height: SQUARE,
            animationDelay: `${-square.delay}s`,
            animationDuration: `${square.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
