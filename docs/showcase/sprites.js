/* Ghost Pirate showcase — reads assets/src/sprites.json as the only source of truth.
 * Rendering, per-frame playback, pause control and reduced-motion handling live here. */

const data = await fetch("../../assets/src/sprites.json").then((r) => r.json());
export const GHOSTS = data.ghost;
export const CANDIDATES = data.candidates;

const SIZE = 16;
const PAD = 1;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Draw one frame with a 1px outline. Each pixel is exactly aligned to the device grid. */
export function drawSprite(canvas, sprite, frameIndex, cssSize) {
  const rows = sprite.frames[frameIndex % sprite.frames.length].rows;
  const cells = SIZE + PAD * 2;
  const dpr = Math.min(4, window.devicePixelRatio || 1);
  const px = Math.max(1, Math.round((cssSize * dpr) / cells));
  canvas.width = canvas.height = px * cells;
  canvas.style.width = canvas.style.height = `${cssSize}px`;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const solid = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE && rows[y][x] !== ".";

  ctx.fillStyle = sprite.outline || "#14161C";
  for (let y = -1; y <= SIZE; y++) {
    for (let x = -1; x <= SIZE; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        ctx.fillRect((x + PAD) * px, (y + PAD) * px, px, px);
      }
    }
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const ch = rows[y][x];
      if (ch === ".") continue;
      ctx.fillStyle = sprite.palette[ch];
      ctx.fillRect((x + PAD) * px, (y + PAD) * px, px, px);
    }
  }
}

/** Playback that honours each frame's own ms. Returns { stop, setPaused, setGhost }. */
export function createPlayer(canvas, cssSize) {
  let sprite;
  let frame = 0;
  let startedAt = 0;
  let paused = !reduceMotion.matches;
  let timer;

  const show = () => drawSprite(canvas, sprite, frame, cssSize);
  const schedule = () => {
    clearTimeout(timer);
    if (paused || !sprite || sprite.frames.length < 2) return;
    const left = Math.max(0, sprite.frames[frame].ms - (Date.now() - startedAt));
    timer = setTimeout(() => {
      frame = (frame + 1) % sprite.frames.length;
      startedAt = Date.now();
      show();
      schedule();
    }, left);
  };

  return {
    setGhost(next) {
      sprite = next;
      frame = 0;
      startedAt = Date.now();
      show();
      schedule();
    },
    setPaused(next) {
      paused = next;
      if (next) clearTimeout(timer);
      else {
        startedAt = Date.now();
        schedule();
      }
    },
    get paused() {
      return paused;
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
