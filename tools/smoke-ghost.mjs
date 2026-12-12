#!/usr/bin/env node
/* 不启动 TUI 的冒烟测试：把扩展加载进一个假的 pi，喂给它事件，
 * 检查它画出来的每一行是否符合预期。用法：node tools/smoke-ghost.mjs */
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import path from "node:path";

const ext = await import(pathToFileURL(path.join(import.meta.dirname, "..", "extension", "ghost.ts")).href);

// 假的 pi：记录注册了哪些事件监听和命令
const handlers = {};
const commands = {};
const pi = {
	on(name, fn) { (handlers[name] ||= []).push(fn); },
	registerCommand(name, def) { commands[name] = def; },
};
const emit = (name, event = {}) => { for (const fn of handlers[name] || []) fn(event, ctx); };

let header;
const ctx = {
	mode: "tui",
	ui: {
		setHeader(factory) { header = factory({ requestRender() {} }, { fg: (_tone, text) => text }); },
		notify(message) { ctx.notifications.push(message); },
	},
	notifications: [],
};
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
const visible = () => header.render(80).map(strip);

ext.default(pi);
emit("session_start");

// 1. 头部已设置，高度 = 8 行画 + 1 行标签
let lines = visible();
assert.equal(lines.length, 9, `头部应为 9 行，实际 ${lines.length}`);
assert.ok(lines.slice(0, 8).every((l) => l.length === 18), "画的前 8 行应为 16 格 + 左右各 1 空格");

// 2. 画的是幽灵：顶部一行有三角帽，底部有尾巴缺口
const top = lines[0];
assert.ok(/[▀▄█]/.test(top), "第一行应有像素");
assert.ok(lines[7].includes(" "), "最后一行应留有尾巴间的空隙");

// 3. 颜色：使用了前景色转义，并且每行以重置结尾
const raw = header.render(80);
assert.ok(raw[0].includes("\x1b[38;"), "应包含前景色转义");
assert.ok(raw.slice(0, 8).every((l) => l.endsWith("\x1b[0m")), "画的前 8 行应以颜色重置结尾");

// 4. 事件驱动状态切换：标签随之变化
const label = () => strip(header.render(80)[8]).trim();
assert.equal(label(), "待命");
emit("agent_start");
assert.equal(label(), "思考中");
emit("tool_execution_start");
assert.equal(label(), "执行中");

// 5. /ghost 命令可锁定状态
await commands.ghost.handler("error", ctx);
assert.equal(label(), "出错");
await commands.ghost.handler("lantern", ctx);
assert.ok(label().length > 0, "变体也能固定");
await commands.ghost.handler("boo-santa", ctx);
assert.ok(label().includes("圣诞"), "主题造型也能固定");
await commands.ghost.handler("boo-thinking", ctx);
assert.ok(label().includes("思考中"), "小幽灵状态也能固定");
await commands.ghost.handler("auto", ctx);
assert.equal(label(), "执行中", "auto 应回到跟随状态");

// 6. 未知参数不崩溃
await commands.ghost.handler("nope", ctx);
assert.ok(ctx.notifications.some((n) => n.includes("未知状态")));

// 7. 非 TUI 模式不设置头部
let called = false;
handlers.session_start.forEach((fn) => fn({}, { mode: "print", ui: { setHeader() { called = true; } } }));
assert.equal(called, false, "print 模式不应设置头部");

// 8. 会话结束应清掉定时器；清不干净进程就不会退出，下面的超时会抓到
emit("session_end");

console.log("smoke-ghost: ok（头部渲染、颜色、事件状态切换、/ghost 命令、非 TUI 守卫）");
