#!/usr/bin/env node
/* 校验 assets/src/sprites.json：每个形象每帧必须是 16 行 x 16 列，
 * 每个非透明字符都必须在调色板里，帧时长必须是正整数。
 * 退出码 0 = 通过，1 = 失败。用法：node tools/validate.js [file]
 */
const fs = require('fs');
const path = require('path');

const SIZE = 16;
const file = process.argv[2] || path.join(__dirname, '..', 'assets', 'src', 'sprites.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = [];

const hex = /^#[0-9A-Fa-f]{6}$/;

function checkSprite(s, group) {
  if (!s.id || !s.name) errors.push(`${group}: 缺少 id 或 name`);
  if (!s.palette || typeof s.palette !== 'object') errors.push(`${s.id}: 缺少 palette`);
  if (s.outline && !hex.test(s.outline)) errors.push(`${s.id}: outline 不是 #RRGGBB`);
  Object.entries(s.palette || {}).forEach(([k, v]) => {
    if (!hex.test(v)) errors.push(`${s.id}: 调色板 ${k} 不是 #RRGGBB（${v}）`);
  });
  if (!Array.isArray(s.frames) || s.frames.length < 1) errors.push(`${s.id}: 至少需要 1 帧`);
  (s.frames || []).forEach((f, i) => {
    const tag = `${s.id} 帧 ${i}`;
    if (!Number.isInteger(f.ms) || f.ms <= 0) errors.push(`${tag}: ms 必须是正整数`);
    if (!Array.isArray(f.rows) || f.rows.length !== SIZE) {
      errors.push(`${tag}: 需要 ${SIZE} 行，实际 ${f.rows && f.rows.length}`);
      return;
    }
    f.rows.forEach((row, y) => {
      if (row.length !== SIZE) errors.push(`${tag} 第 ${y} 行：需要 ${SIZE} 列，实际 ${row.length}`);
      for (const ch of row) {
        if (ch !== '.' && !(ch in (s.palette || {}))) errors.push(`${tag} 第 ${y} 行：字符 ${ch} 不在调色板`);
      }
    });
  });
}

(data.candidates || []).forEach((s) => checkSprite(s, 'candidates'));
(data.ghost || []).forEach((s) => checkSprite(s, 'ghost'));

const ids = [...(data.candidates || []), ...(data.ghost || [])].map((s) => s.id);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dup.length) errors.push(`id 重复：${[...new Set(dup)].join(', ')}`);

if (errors.length) {
  console.error(`validate: ${errors.length} 个问题`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`validate: ok（${(data.candidates || []).length} 个候选，${(data.ghost || []).length} 个幽灵形象）`);
