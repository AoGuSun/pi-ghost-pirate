/**
 * Ghost Pirate mascot for the Pi coding agent.
 *
 * - Startup header: the 16x16 ghost drawn with half-block characters (8 lines).
 * - Footer status: a state label that follows what the agent is doing.
 *
 * The pixel art lives in assets/src/sprites.json (CC BY-NC 4.0).
 * This file is the MIT-licensed code that draws it.
 */
import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Frame = { rows: string[]; ms: number };
type Ghost = { id: string; name: string; palette: Record<string, string>; outline?: string; frames: Frame[] };
type State = "idle" | "thinking" | "working" | "waiting" | "success" | "error" | "sleeping";

const SIZE = 16;
const here = dirname(fileURLToPath(import.meta.url));

/** 像素数据的候选位置：从仓库直接加载、把扩展目录装进 pi、把单个文件放进 pi 的扩展目录。 */
const SPRITE_CANDIDATES = [
	join(here, "..", "assets", "src", "sprites.json"),
	join(here, "..", "..", "assets", "src", "sprites.json"),
	join(here, "..", "..", "..", "assets", "src", "sprites.json"),
];
const spritesPath = SPRITE_CANDIDATES.find((p) => existsSync(p));
if (!spritesPath) {
	throw new Error(`ghost-pirate: 找不到 assets/src/sprites.json，已尝试：${SPRITE_CANDIDATES.join(", ")}`);
}
const data = JSON.parse(readFileSync(spritesPath, "utf8")) as { ghost: Ghost[] };
const GHOSTS: Record<string, Ghost> = Object.fromEntries(data.ghost.map((g) => [g.id, g]));

// pi 的 theme.fg / theme.bg 只接受主题语义色；具体颜色要通过 theme.colors 换算，
// 所以这里自己生成 ANSI，并按终端能力选真彩或 256 色。
const supportsTruecolor = (): boolean => process.env.COLORTERM === "truecolor" || process.env.COLORTERM === "24bit";

const rgb = (hex: string): [number, number, number] => [
	parseInt(hex.slice(1, 3), 16),
	parseInt(hex.slice(3, 5), 16),
	parseInt(hex.slice(5, 7), 16),
];

/** sRGB -> xterm 256 色索引（6x6x6 立方体）。 */
function to256(hex: string): number {
	const [r, g, b] = rgb(hex);
	return 16 + 36 * Math.round(r / 51) + 6 * Math.round(g / 51) + Math.round(b / 51);
}

const fg = (hex: string): string => (supportsTruecolor() ? `\x1b[38;2;${rgb(hex).join(";")}m` : `\x1b[38;5;${to256(hex)}m`);
const bg = (hex: string): string => (supportsTruecolor() ? `\x1b[48;2;${rgb(hex).join(";")}m` : `\x1b[48;5;${to256(hex)}m`);
const RESET = "\x1b[0m";

/**
 * 用上下半块画一帧：一个终端格子放上下两个像素，16x16 变成 8 行 x 16 列。
 * 左右各留 1 格空白，避免幽灵贴着屏幕边缘。
 */
function renderFrame(ghost: Ghost, frameIndex: number): string[] {
	const rows = ghost.frames[frameIndex % ghost.frames.length].rows;
	const at = (x: number, y: number): string | null =>
		x >= 0 && x < SIZE && y >= 0 && y < SIZE && rows[y][x] !== "." ? ghost.palette[rows[y][x]] : null;

	const lines: string[] = [];
	for (let y = 0; y < SIZE; y += 2) {
		let line = " ";
		for (let x = 0; x < SIZE; x++) {
			const top = at(x, y);
			const bottom = at(x, y + 1);
			if (top === null && bottom === null) {
				line += " ";
			} else if (bottom === null) {
				line += `${fg(top)}▀`;
			} else if (top === null) {
				line += `${fg(bottom)}▄`;
			} else if (top === bottom) {
				line += `${fg(top)}▀`;
			} else {
				line += `${fg(top)}${bg(bottom)}▀`;
			}
		}
		lines.push(`${line} ${RESET}`);
	}
	return lines;
}


const LABELS: Record<State, string> = {
	idle: "待命",
	thinking: "思考中",
	working: "执行中",
	waiting: "等待输入",
	success: "完成",
	error: "出错",
	sleeping: "休眠",
};

/** 当前状态机。事件只改 state，由定时器按帧时长刷新画面。 */
function createState() {
	let state: State = "idle";
	let lastChange = Date.now();
	return {
		get: () => state,
		set(next: State) {
			if (state === next) return;
			state = next;
			lastChange = Date.now();
		},
		/** 只有「完成 / 出错」这类结束态会自动回到待命；
		 * 思考和执行可能持续很久且中途没有新事件，必须保持到 agent 结束。 */
		idleAfter(ms: number) {
			if ((state === "success" || state === "error") && Date.now() - lastChange >= ms) state = "idle";
		},
	};
}

export default function ghostPirate(pi: ExtensionAPI) {
	if (GHOSTS.idle === undefined) throw new Error("ghost-pirate: sprites.json 里没有 idle 形象");

	const state = createState();
	let mode: "auto" | State = "auto";
	let timer: ReturnType<typeof setInterval> | undefined;
	let frameIndex = 0;
	let frameStartedAt = Date.now();
	let frameGhost: Ghost | undefined;
	let tuiRef: { requestRender(): void } | undefined;

	const current = (): Ghost => GHOSTS[(mode === "auto" ? state.get() : mode) as State] ?? GHOSTS.idle;

	function draw(theme: Theme): string[] {
		const ghost = current();
		const art = renderFrame(ghost, frameIndex);
		const key = (mode === "auto" ? state.get() : mode) as State;
		const label = theme.fg("dim", `  ${LABELS[key] ?? ghost.name}`);
		return [...art, label];
	}

	function start() {
		if (timer) return;
		// 每 50ms 看一次表，当前帧停留满它的 ms 才切到下一帧；
		// 只在换帧时请求重绘，平时不打扰 pi 的渲染。
		timer = setInterval(() => {
			const now = Date.now();
			state.idleAfter(2500);
			const ghost = current();
			if (ghost !== frameGhost) {
				frameGhost = ghost;
				frameIndex = 0;
				frameStartedAt = now;
				tuiRef?.requestRender();
				return;
			}
			if (now - frameStartedAt >= ghost.frames[frameIndex].ms) {
				frameIndex = (frameIndex + 1) % ghost.frames.length;
				frameStartedAt = now;
				tuiRef?.requestRender();
			}
		}, 50);
	}
	function stop() {
		if (timer) clearInterval(timer);
		timer = undefined;
	}

	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;
		ctx.ui.setHeader((tui, theme) => {
			tuiRef = tui;
			return {
				render: () => draw(theme),
				invalidate() {},
			};
		});
		start();
	});

	pi.on("agent_start", () => state.set("thinking"));
	pi.on("turn_start", () => state.set("thinking"));
	pi.on("tool_execution_start", () => state.set("working"));
	pi.on("tool_execution_end", (event) => {
		if (event.isError) state.set("error");
	});
	pi.on("agent_settled", () => state.set(state.get() === "error" ? "error" : "success"));

	pi.on("session_end", () => stop());

	pi.registerCommand("ghost", {
		description: "Lock the ghost to one state, or return to following the agent",
		handler: async (args, ctx) => {
			const arg = args.trim();
			if (arg === "auto" || arg === "") {
				mode = "auto";
				ctx.ui.notify("ghost-pirate: 跟随 agent 状态");
				return;
			}
			if (arg in GHOSTS) {
				mode = arg as State;
				ctx.ui.notify(`ghost-pirate: 固定为 ${GHOSTS[arg].name}`);
				return;
}
			ctx.ui.notify(`ghost-pirate: 未知状态 ${arg}`);
		},
	});
}
