# Ghost Pirate · 幽灵海盗

[简体中文](README.md) · **English**

[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE) [![License: CC BY-NC 4.0](https://img.shields.io/badge/art-CC%20BY--NC%204.0-lightgrey.svg)](LICENSE-ART) [![for pi](https://img.shields.io/badge/for-pi%20coding%20agent-blueviolet.svg)](https://pi.dev) [![showcase](https://img.shields.io/badge/showcase-online-brightgreen.svg)](https://aogusun.github.io/pi-ghost-pirate/docs/showcase/)
A pixel-art mascot for the [Pi coding agent](https://pi.dev). A little ghost in a tricorn hat that sits in pi's startup header and changes expression with what the agent is doing.

<img src="assets/png/hero.png" alt="Little Boo, the Ghost Pirate mascot: a round pale ghost with a navy tricorn hat, rosy cheeks and a small mouth" width="256" height="256">

## What it does · 功能

- **7 working states** driven by pi's agent events: idle, thinking, working, waiting, success, error, sleeping. Each state comes in two sizes: Little Boo and the full-size ghost.
- **4 variants**: Ghost Captain, Bandana Ghost, Little Boo, Lantern Ghost.
- **16 × 16 sprites** drawn with terminal half-block characters, so it needs no image support in the terminal.
- **Truecolor or 256 colors**, chosen from `COLORTERM`.

## Install · 安装

Requires a working pi installation.

```sh
git clone https://github.com/AoGuSun/pi-ghost-pirate
cd pi-ghost-pirate
pi -e ./extension/ghost.ts
```

`-e` loads the extension for that session only. To load it every time, copy or link the whole `extension/` folder into `~/.pi/agent/extensions/`:

```sh
ln -s "$PWD/extension" ~/.pi/agent/extensions/ghost-pirate
```

Copy the folder, not the single file. The extension looks for `assets/src/sprites.json` next to its own folder, then two and three levels up, so a symlink or a copy of the whole repository both work.

## Commands · 命令

| Command | Effect |
|---|---|
| `/ghost auto` | Follow the agent state (default) |
| `/ghost <state>` | Lock the ghost to one state, for example `/ghost error` |

Any variant or Little Boo theme id also works: `/ghost captain`, `/ghost bandana`, `/ghost mini`, `/ghost lantern`, or one of the themes below such as `/ghost boo-santa`.

## States · 状态

| State | Shown when | Looks like |
|---|---|---|
| idle | no task running | blinks now and then |
| thinking | the agent starts, or a new turn begins | looks up at a small gold question mark |
| working | a tool is called | watches a gold progress block, small hammers tap at both sides |
| waiting | reserved for a confirmation prompt | round open mouth, two dots above the hat |
| success | the agent settles without an error | closed smiling eyes, blush, sparkles |
| error | a tool reports an error | red × eyes, frown, flashing red exclamation mark |
| sleeping | reserved for an idle session | closed eyes, a red Z |

The `waiting` and `sleeping` sprites are drawn and can be locked with `/ghost`, but the extension does not switch to them on its own yet. See [Roadmap](#roadmap).

The two rows match one to one: Little Boo on top, the full-size ghost below.

![The seven working states: Little Boo on the top row, the full-size ghost on the bottom row](assets/png/ghost-states-both-en.png)

## Showcase · 展示

### The four variants · 四个变体

![Ghost Captain, Bandana Ghost, Little Boo and Lantern Ghost](assets/png/ghost-variants-en.png)

### Little Boo in eight themes · 小幽灵的八个主题造型

The same round ghost with a different hat for each occasion: Santa, birthday, pumpkin, bunny ears, graduation cap, beret, heart and flower.

![Little Boo wearing a Santa hat, a party hat, a pumpkin, bunny ears, a graduation cap, a beret, a heart and a flower](assets/png/boo-themes-en.png)
The showcase page has every state, every variant and three candidate designs: the Jolly Roger, the Ghost Pirate that was chosen, and the Kraken kept as a runner-up. It is a static site with no build step:

```sh
python3 -m http.server 8765
# open http://127.0.0.1:8765/docs/showcase/
```

It needs a local server because the page fetches `assets/src/sprites.json` as a module.

### The three candidate designs · 三个候选形象

The Jolly Roger, the Ghost Pirate that was chosen, and the Kraken kept as a runner-up.

![The Jolly Roger, the Ghost Pirate and the Kraken](assets/png/candidates-en.png)
## Repository layout · 目录结构

```
assets/src/sprites.json   every sprite and frame: the only source of truth for the art
assets/png/               images exported from sprites.json
extension/ghost.ts        the pi extension
docs/showcase/            the showcase site
tools/                    validation, export and tests
```

## Development · 开发

```sh
node tools/validate.js          # check every sprite is 16x16 and its colors are defined
python3 tools/export.py        # export PNGs and a terminal preview into assets/png (needs Pillow)
node tools/smoke-ghost.mjs     # extension logic without a terminal: rendering, colors, state, commands
node tools/test-timing.mjs      # frame timing and state machine, about 19 seconds
```

To change a sprite, edit `assets/src/sprites.json`, run `validate.js`, then `export.py`. Each character in a row is a palette key and `.` is transparent. Each frame carries its own duration in milliseconds.

## Roadmap · 后续计划

- Switch to `waiting` when pi shows a confirmation dialog.
- Switch to `sleeping` after a long idle period.
- A smaller footer sprite that sits next to the prompt.

## License · 许可

Code is released under the [MIT License](LICENSE). The Ghost Pirate character and all artwork, including the pixel matrices in `assets/src/sprites.json` and every image in `assets/png/`, are released under [CC BY-NC 4.0](LICENSE-ART): share and adapt with attribution, for non-commercial use. For commercial use of the character please open an issue. See [LICENSE.md](LICENSE.md) for the boundary between the two.

"pi" refers to the Pi coding agent by Earendil Works. The brand colors used in some sprites are taken from the Pi logo. This project is not affiliated with or endorsed by Earendil Works.
