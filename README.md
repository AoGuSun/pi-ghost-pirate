# Ghost Pirate · 幽灵海盗

**简体中文** · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE) [![License: CC BY-NC 4.0](https://img.shields.io/badge/art-CC%20BY--NC%204.0-lightgrey.svg)](LICENSE-ART) [![for pi](https://img.shields.io/badge/for-pi%20coding%20agent-blueviolet.svg)](https://pi.dev) [![showcase](https://img.shields.io/badge/showcase-online-brightgreen.svg)](https://aogusun.github.io/pi-ghost-pirate/docs/showcase/)

[Pi coding agent](https://pi.dev) 的像素吉祥物。一只戴三角帽的小幽灵，坐在 pi 的启动头部，并随 agent 正在做的事情变换表情。

<img src="assets/png/hero.png" alt="小幽灵：圆滚滚的淡青色小幽灵，戴藏青色三角帽，两颊有腮红" width="256" height="256">

## What it does · 功能

- **7 种工作状态**，由 pi 的 agent 事件驱动：待命、思考中、执行中、等待输入、完成、出错、休眠。每种状态都有小幽灵和大幽灵两个版本。
- **4 个变体**：幽灵船长、头巾幽灵、小幽灵、提灯幽灵。
- **16 × 16 像素**，用终端的上下半块字符绘制，因此不依赖终端的图片显示能力。
- **真彩或 256 色**，根据 `COLORTERM` 自动选择。

## Install · 安装

需要已能正常运行的 pi。

```sh
git clone https://github.com/AoGuSun/pi-ghost-pirate
cd pi-ghost-pirate
pi -e ./extension/ghost.ts
```

`-e` 只在当次会话中加载扩展。若想每次启动都加载，把整个 `extension/` 目录复制或软链到 `~/.pi/agent/extensions/`：

```sh
ln -s "$PWD/extension" ~/.pi/agent/extensions/ghost-pirate
```

要复制的是目录，不是单个文件。扩展会先在自身所在目录旁查找 `assets/src/sprites.json`，再向上两层、三层查找，所以软链或复制整个仓库都可以。

## Commands · 命令

| 命令 | 作用 |
|---|---|
| `/ghost auto` | 跟随 agent 状态（默认） |
| `/ghost <状态>` | 把幽灵固定在某个状态，例如 `/ghost error` |

变体和小幽灵主题造型的 id 同样可用：`/ghost captain`、`/ghost bandana`、`/ghost mini`、`/ghost lantern`，或下文的任一主题，例如 `/ghost boo-santa`。

## States · 状态

| 状态 | 出现时机 | 画面 |
|---|---|---|
| idle 待命 | 没有任务在运行 | 偶尔眨眼 |
| thinking 思考中 | agent 启动，或新的一轮开始 | 抬头看一顶小小的金色问号 |
| working 执行中 | 调用工具时 | 盯着金色进度块，两侧有小锤子敲动 |
| waiting 等待输入 | 预留给确认对话框 | 张成圆形的嘴，帽子上方有两个点 |
| success 完成 | agent 结束且没有出错 | 闭眼微笑，两颊腮红，头顶闪光 |
| error 出错 | 工具报告错误 | 红色 × 眼，皱眉，旁边闪烁红色感叹号 |
| sleeping 休眠 | 预留给长时间空闲 | 闭眼，飘一个红色的 Z |

`waiting` 与 `sleeping` 的形象已经画好，可以用 `/ghost` 固定查看，但扩展目前还不会自动切换到这两种状态。见 [后续计划](#roadmap--后续计划)。

两组一一对应：上面一行是小幽灵，下面一行是大幽灵。

![七种工作状态：上排小幽灵，下排大幽灵](assets/png/ghost-states-both.png)

## Showcase · 展示

### 四个变体

![幽灵船长、头巾幽灵、小幽灵、提灯幽灵](assets/png/ghost-variants.png)

### 小幽灵的八个主题造型

同一只圆滚滚的小幽灵，换上不同的帽子，对应不同的场合：圣诞、生日、南瓜、兔耳、毕业帽、贝雷帽、爱心、花朵。

![小幽灵分别戴着圣诞帽、生日帽、南瓜、兔耳、毕业帽、贝雷帽、爱心和花朵](assets/png/boo-themes.png)
展示页包含所有状态、所有变体，以及三个候选形象：骷髅旗、最终入选的幽灵海盗，以及作为备选保留的小海怪。它是没有构建步骤的静态站点：

```sh
python3 -m http.server 8765
# 打开 http://127.0.0.1:8765/docs/showcase/
```

页面以模块方式读取 `assets/src/sprites.json`，所以需要通过本地服务器访问，不能直接双击打开。
### 三个候选形象

骷髅旗、最终入选的幽灵海盗，以及作为备选保留的小海怪。

![骷髅旗、幽灵海盗、小海怪](assets/png/candidates.png)

## Repository layout · 目录结构

```
assets/src/sprites.json   所有形象与帧：美术的唯一来源
assets/png/               由 sprites.json 导出的图片
extension/ghost.ts        pi 扩展
docs/showcase/            展示站
tools/                    校验、导出与测试
```

## Development · 开发

```sh
node tools/validate.js          # 检查每个形象都是 16x16，且用到的颜色都有定义
python3 tools/export.py         # 导出 PNG 与终端预览到 assets/png（需要 Pillow）
node tools/smoke-ghost.mjs      # 不开终端测试扩展逻辑：渲染、颜色、状态、命令
node tools/test-timing.mjs      # 帧时长与状态机，约 19 秒
```

修改形象时，编辑 `assets/src/sprites.json`，依次运行 `validate.js` 和 `export.py`。行内每个字符都是一个调色板键，`.` 表示透明。每一帧都带有自己的时长，单位为毫秒。

## Roadmap · 后续计划

- 在 pi 弹出确认对话框时切换到 `waiting`。
- 在长时间空闲后切换到 `sleeping`。
- 增加一个更小的底部形象，停在输入框旁边。

## License · 许可

代码以 [MIT 许可证](LICENSE)发布。幽灵海盗形象以及全部美术资产，包括 `assets/src/sprites.json` 里的像素矩阵和 `assets/png/` 下的所有图片，以 [CC BY-NC 4.0](LICENSE-ART)发布：署名后可共享与改编，仅限非商业用途。如需将形象用于商业用途，请提交 issue。两者的边界见 [LICENSE.md](LICENSE.md)。

“pi” 指 Earendil Works 的 Pi coding agent。部分形象使用的品牌色取自 Pi 的标志。本项目与 Earendil Works 无关联，也未获其背书。
