/* Ghost Pirate showcase page logic: mount every sprite, drive the state demo,
 * and wire the pause and theme controls. */
import { CANDIDATES, GHOSTS, drawSprite, createPlayer } from "./sprites.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const players = [];
let paused = reduceMotion.matches;

const byId = (id) => document.getElementById(id);

/** Mount the sprite named by data-ghost / data-candidate inside el. */
function mount(el) {
  const canvas = el.querySelector("canvas");
  const list = el.dataset.candidate ? CANDIDATES : GHOSTS;
  const id = el.dataset.candidate || el.dataset.ghost;
  const sprite = list.find((s) => String(s.id) === id);
  if (!canvas || !sprite) return;
  const player = createPlayer(canvas, Number(canvas.dataset.size) || 128);
  player.setPaused(paused);
  player.setGhost(sprite);
  players.push(player);
}

for (const el of document.querySelectorAll("[data-ghost], [data-candidate]")) mount(el);

const pauseButton = byId("pause");

function applyPaused(next) {
  paused = next;
  for (const player of players) player.setPaused(next);
  pauseButton.textContent = next ? "播放动画" : "暂停动画";
}

pauseButton.addEventListener("click", () => applyPaused(!paused));
reduceMotion.addEventListener("change", (e) => applyPaused(e.matches));
applyPaused(paused);

const demo = createPlayer(byId("demo-big").querySelector("canvas"), 320);
players.push(demo);

function showDemo(id) {
  const ghost = GHOSTS.find((g) => g.id === id);
  if (!ghost) return;
  demo.setGhost(ghost);
  demo.setPaused(paused);
  drawSprite(byId("demo-small"), ghost, 0, 16);
  byId("demo-label").textContent = ghost.name;
  byId("demo-when").textContent = ghost.desc;
  for (const b of document.querySelectorAll("[data-demo-btn]")) {
    const on = b.dataset.demoBtn === id;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

for (const btn of document.querySelectorAll("[data-demo-btn]")) {
  btn.addEventListener("click", () => showDemo(btn.dataset.demoBtn));
}
showDemo("idle");

byId("theme").addEventListener("click", () => {
  const root = document.documentElement;
  if (root.dataset.theme === "dark") delete root.dataset.theme;
  else root.dataset.theme = "dark";
});
