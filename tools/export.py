#!/usr/bin/env python3
"""从 assets/src/sprites.json 导出图片。

输出（全部进入 assets/png/，由 .gitattributes 视为美术资产）：
  candidates/<slug>-<frame>.png     每个候选形象的每一帧（含 1px 描边）
  ghost/<id>-<frame>.png             每个幽灵形象的每一帧（含 1px 描边）
  ghost-states.png                  7 种工作状态的首帧横向拼成一张
  ghost-variants.png                4 个变体的首帧横向拼成一张
  candidates.png                    骷髅旗、幽灵海盗、小海怪三个候选形象的首帧横向拼成一张
  terminal-preview.txt              终端里的实际画法（半块字符 + 256 色），供人眼比对

只依赖 Pillow。用法：python3 tools/export.py [scale]
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "src", "sprites.json")
OUT = os.path.join(ROOT, "assets", "png")
SIZE = 16
PAD = 1  # 描边占 1px
CELL = SIZE + PAD * 2


def load():
    with open(SRC, encoding="utf-8") as f:
        return json.load(f)


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def render(sprite, frame, scale, outline=True):
    """返回带 RGBA 的单帧图像。"""
    img = Image.new("RGBA", (CELL * scale, CELL * scale), (0, 0, 0, 0))
    px = img.load()
    assert px is not None, "Pillow 像素访问对象不可用"
    rows = frame["rows"]

    def solid(x, y):
        return 0 <= x < SIZE and 0 <= y < SIZE and rows[y][x] != "."

    def put(x, y, color):
        """把第 (x, y) 个像素块（含描边用到的 -1 和 SIZE）画成 color。"""
        for dy in range(scale):
            for dx in range(scale):
                px[(x + PAD) * scale + dx, (y + PAD) * scale + dy] = color

    if outline:
        o = hex_rgb(sprite.get("outline") or "#14161C") + (255,)
        for y in range(-1, SIZE + 1):
            for x in range(-1, SIZE + 1):
                if solid(x, y):
                    continue
                if solid(x - 1, y) or solid(x + 1, y) or solid(x, y - 1) or solid(x, y + 1):
                    put(x, y, o)

    for y in range(SIZE):
        for x in range(SIZE):
            ch = rows[y][x]
            if ch == ".":
                continue
            put(x, y, hex_rgb(sprite["palette"][ch]) + (255,))
    return img


def save(img, *parts):
    path = os.path.join(OUT, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    return path


def strip(sprites, scale, gap):
    """把多个形象的首帧横向拼成一张。"""
    imgs = [render(s, s["frames"][0], scale) for s in sprites]
    w = sum(i.width for i in imgs) + gap * (len(imgs) - 1)
    out = Image.new("RGBA", (w, imgs[0].height), (0, 0, 0, 0))
    x = 0
    for i in imgs:
        out.paste(i, (x, 0))
        x += i.width + gap
    return out


def grid(sprites, scale, gap, cols):
    imgs = [render(s, s["frames"][0], scale) for s in sprites]
    w, h = imgs[0].size
    rows = (len(imgs) + cols - 1) // cols
    out = Image.new("RGBA", (cols * w + (cols - 1) * gap, rows * h + (rows - 1) * gap), (0, 0, 0, 0))
    for n, i in enumerate(imgs):
        out.paste(i, ((n % cols) * (w + gap), (n // cols) * (h + gap)))
    return out


def to_256(h):
    """sRGB -> xterm 256 色索引（6x6x6 立方体）。"""
    r, g, b = hex_rgb(h)
    return 16 + 36 * round(r / 51) + 6 * round(g / 51) + round(b / 51)


def terminal_lines(sprite, frame):
    """用上下半块 ▀ 把两行像素合成一行终端文本。"""
    rows = frame["rows"]

    def at(x, y):
        if 0 <= x < SIZE and 0 <= y < SIZE and rows[y][x] != ".":
            return to_256(sprite["palette"][rows[y][x]])
        return None

    def fg(idx):
        return "" if idx is None else f"\x1b[38;5;{idx}m"

    def bg(idx):
        return "" if idx is None else f"\x1b[48;5;{idx}m"

    lines = []
    for y in range(0, SIZE, 2):
        parts = []
        for x in range(SIZE):
            top, bottom = at(x, y), at(x, y + 1)
            if top is None and bottom is None:
                parts.append(" ")
            elif bottom is None:
                parts.append(fg(top) + "▀")
            elif top is None:
                parts.append(fg(bottom) + "▄")
            else:
                parts.append(fg(top) + bg(bottom) + "▀")
        lines.append("".join(parts) + "\x1b[0m")
    return lines


def main():
    scale = int(sys.argv[1]) if len(sys.argv) > 1 else 16
    data = load()
    n = 0
    for s in data["candidates"]:
        for i, f in enumerate(s["frames"]):
            save(render(s, f, scale), "candidates", f"{s['slug']}-{i}.png")
            n += 1
    for s in data["ghost"]:
        for i, f in enumerate(s["frames"]):
            save(render(s, f, scale), "ghost", f"{s['id']}-{i}.png")
            n += 1

    states = [s for s in data["ghost"] if s["kind"] == "state"]
    variants = [s for s in data["ghost"] if s["kind"] == "variant"]
    save(strip(states, scale, scale * 2), "ghost-states.png")
    save(strip(variants, scale, scale * 2), "ghost-variants.png")
    # 候选拼图只展示三个：骷髅旗、幽灵海盗（入选）、小海怪（备选，排在末尾）
    shown = [next(s for s in data["candidates"] if s["slug"] == slug) for slug in ("jolly-roger", "ghost", "kraken")]
    save(strip(shown, scale, scale * 2), "candidates.png")
    # 主图：小幽灵（mini）的第一帧，放大一倍导出，用作 README 封面
    hero = next(s for s in data["ghost"] if s["id"] == "mini")
    save(render(hero, hero["frames"][0], scale * 2), "hero.png")

    # 小幽灵的 8 个主题造型：4 列 2 行
    boos = [s for s in data["ghost"] if s["kind"] == "boo"]
    save(grid(boos, scale, scale * 2, 4), "boo-themes.png")

    # 终端预览：7 种状态首帧，直接 cat 这个文件就能在终端看到幽灵
    with open(os.path.join(OUT, "terminal-preview.txt"), "w", encoding="utf-8") as f:
        for s in states:
            f.write(f"# {s['id']}\n")
            f.write("\n".join(terminal_lines(s, s["frames"][0])) + "\n\n")
    print(f"export: {n} 帧 + 4 张拼图 + 主图 + 终端预览 -> assets/png（scale={scale}）")


if __name__ == "__main__":
    main()
