#!/usr/bin/env node
/* 展示站自检：在 cdp-chrome 实例上量画布是否真的画了像素、按钮是否生效、页面是否溢出。
 * 用法：node tools/check-showcase.mjs <port> <url> [out.png] [theme] */
const [port, url, out, theme] = process.argv.slice(2);

const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
await send("Page.enable");
await send("Page.navigate", { url });
await sleep(1500);
if (theme) {
  await evaluate(`document.documentElement.dataset.theme = "${theme}"`);
  await sleep(200);
}

const errors = await evaluate(`window.__errors || []`);
const report = await evaluate(`(() => {
  const hash = (c) => { const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i+1]*7 + d[i+2]*13 + d[i+3]) >>> 0; return h; };
  const canvases = [...document.querySelectorAll('canvas')].map((c) => {
    const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i+3] > 0) n++;
    return { key: c.closest('[data-ghost],[data-candidate]')?.className || c.id || 'demo', painted: n, hash: hash(c) };
  });
  return {
    count: canvases.length,
    blank: canvases.filter((c) => c.painted === 0).length,
    demoHash: hash(document.querySelector('#demo-big canvas')),
    label: document.getElementById('demo-label').textContent,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    pauseText: document.getElementById('pause').textContent,
    canvases,
  };
})()`);

console.log(`theme=${theme || "auto"} canvases=${report.count} blank=${report.blank} overflowX=${report.overflowX} (${report.scrollW}/${report.clientW})`);
console.log(`  label="${report.label}" pause="${report.pauseText}" demoHash=${report.demoHash}`);
if (errors.length) console.log("  page errors:", errors);

// 状态切换
await evaluate(`document.querySelector('[data-demo-btn="error"]').click()`);
await sleep(150);
const after = await evaluate(`(() => { const c = document.querySelector('#demo-big canvas'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i+1]*7 + d[i+2]*13 + d[i+3]) >>> 0; return { label: document.getElementById('demo-label').textContent, hash: h, pressed: document.querySelector('[data-demo-btn].is-on')?.dataset.demoBtn }; })()`);
console.log(`  click error -> label="${after.label}" pressed=${after.pressed} demoChanged=${after.hash !== report.demoHash}`);

// 暂停：两次采样指纹应相同
await evaluate(`document.getElementById('pause').click()`);
await sleep(100);
const p1 = await evaluate(`(() => { const c = document.querySelector('#demo-big canvas'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i+1]*7 + d[i+2]*13 + d[i+3]) >>> 0; return h; })()`);
await sleep(700);
const p2 = await evaluate(`(() => { const c = document.querySelector('#demo-big canvas'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i+1]*7 + d[i+2]*13 + d[i+3]) >>> 0; return h; })()`);
const pauseText = await evaluate(`document.getElementById('pause').textContent`);
console.log(`  paused -> stable=${p1 === p2} pauseText="${pauseText}"`);

if (out) {
  const height = await evaluate(`document.documentElement.scrollHeight`);
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height, deviceScaleFactor: 2, mobile: false });
  await sleep(400);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const fs = await import("node:fs");
  fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
  console.log(`  saved ${out} (height ${height})`);
}
ws.close();
