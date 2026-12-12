#!/usr/bin/env node
/* 帧时长与状态机测试（真实计时，约 19 秒）。
 * 扩展必须按每帧自己的 ms 播放，而不是等时长轮换。
 * 用法：node tools/test-timing.mjs */
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import path from "node:path";

const ext = await import(pathToFileURL(path.join(import.meta.dirname, "..", "extension", "ghost.ts")).href);
const handlers = {};
const register = (name, fn) => {
	(handlers[name] ||= []).push(fn);
};
ext.default({ on: register, registerCommand() {} });
const emit = (name, event = {}) => {
	for (const fn of handlers[name] || []) fn(event, { mode: "tui", ui: {} });
};

let header;
const setHeader = (factory) => {
	header = factory({ requestRender() {} }, { fg: (_tone, text) => text });
};
for (const fn of handlers.session_start) fn({}, { mode: "tui", ui: { setHeader } });

const render = () => header.render(80);
const art = () => render().slice(0, 8).join("\n");
const label = () => render()[8].trim();

// 眼睛是黑色 #14161C。睁眼时黑色是格子的前景（上半），眨眼时眼睛落到格子下半，黑色是背景。
const ESC = String.fromCharCode(27);
const BLACK_FG = new RegExp(`${ESC}\\[38;2;20;22;28m`);
const BLACK_BG = new RegExp(`${ESC}\\[48;2;20;22;28m`);
function eyeKind() {
	const row = render()[3];
	if (BLACK_BG.test(row)) return "blink";
	if (BLACK_FG.test(row)) return "open";
	return "other";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tally(ms, classify) {
	const counts = {};
	let n = 0;
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		const k = classify();
		counts[k] = (counts[k] || 0) + 1;
		n++;
		await sleep(20);
	}
	return { counts, n };
}

const pct = (c, n) => (100 * c) / n;
const within = (value, low, high) => value >= low && value <= high;

try {
	// 1. 待命：睁眼 3000ms、眨眼 140ms，眨眼应占约 4.5%
	const idle = await tally(6600, eyeKind);
	const blink = pct(idle.counts.blink || 0, idle.n);
	console.log(`待命 6.6s：眨眼占 ${blink.toFixed(1)}%（期望约 4.5%）`);
	assert.ok(within(blink, 2, 8), `待命时眨眼占比应在 2%–8%，实际 ${blink.toFixed(1)}%`);
	assert.equal(idle.counts.other || 0, 0, "不应出现既非睁眼也非眨眼的画面");

	// 2. 执行中：两帧各 220ms，应各占一半
	emit("tool_execution_start");
	assert.equal(label(), "执行中");
	const working = await tally(2200, art);
	const kinds = Object.keys(working.counts).length;
	const shares = Object.values(working.counts).map((c) => pct(c, working.n)).sort((a, b) => b - a);
	const sharesText = shares.map((s) => `${s.toFixed(0)}%`).join(" / ");
	console.log(`执行中 2.2s：${kinds} 种画面，占比 ${sharesText}`);
	assert.equal(kinds, 2, "执行中应正好在两帧之间切换");
	assert.ok(shares.every((s) => within(s, 35, 65)), "执行中两帧应各占约一半");

	// 3. 长时间执行不会中途变回待命
	await sleep(3000);
	assert.equal(label(), "执行中", "3 秒没有新事件时仍应保持执行中");

	// 4. 结束后显示完成，稍后自动回到待命
	emit("agent_settled");
	assert.equal(label(), "完成");
	await sleep(3200);
	assert.equal(label(), "待命", "完成后应自动回到待命");

	// 5. 出错在 agent 结束后保持，再自动回到待命
	emit("tool_execution_start");
	emit("tool_execution_end", { isError: true });
	assert.equal(label(), "出错");
	emit("agent_settled");
	assert.equal(label(), "出错", "agent 结束不应清掉出错状态");
	await sleep(3200);
	assert.equal(label(), "待命", "出错后应自动回到待命");

	console.log("test-timing: ok（帧时长按 ms 播放、执行态不回落、结束态自动回待命）");
} finally {
	emit("session_end");
}
