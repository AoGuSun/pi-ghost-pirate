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

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "src", "sprites.json")
OUT = os.path.join(ROOT, "assets", "png")
SIZE = 16
PAD = 1  # 描边占 1px
CELL = SIZE + PAD * 2

# 名称字体：需要同时含中英文字形。按顺序找第一个存在的。
FONT_CANDIDATES = [
    os.path.expanduser("~/Library/Fonts/NotoSansSC.ttf"),
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/Supplemental/Songti.ttc",
]
LABEL_COLOR = (20, 20, 20)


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

def label_font(size):
    """返回能画中文的字体；都找不到时用 Pillow 默认字体。"""
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def name_of(sprite, lang):
    return sprite["name"] if lang == "zh" else sprite["en"]


def sheet(sprites, scale, gap, cols, lang):
    """把多个形象排成网格，并在每个形象下方居中写上名称。
    铺白色底衬，保证在 GitHub 的浅色和深色主题下都能看清。"""
    font = label_font(scale)
    imgs = [render(s, s["frames"][0], scale) for s in sprites]
    w, h = imgs[0].size
    pad = scale  # 左右留白
    margin = scale  # 图片外边距
    label_h = scale * 2  # 名称行高度
    rows = (len(imgs) + cols - 1) // cols
    cell_w = w + pad * 2
    cell_h = h + gap + label_h
    bg = Image.new("RGBA", (cols * cell_w + (cols - 1) * gap + margin * 2, rows * cell_h + (rows - 1) * gap + margin * 2), (255, 255, 255, 255))
    draw = ImageDraw.Draw(bg)
    for n, (sprite, img) in enumerate(zip(sprites, imgs, strict=True)):
        x0 = margin + (n % cols) * (cell_w + gap)
        y0 = margin + (n // cols) * (cell_h + gap)
        bg.paste(img, (x0 + pad, y0), img)
        text = name_of(sprite, lang)
        tw = draw.textlength(text, font=font)
        draw.text((x0 + (cell_w - tw) / 2, y0 + h + gap), text, font=font, fill=LABEL_COLOR + (255,))
    return bg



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
    gap = scale * 2
    # 四张拼图都带名称，中文版用原名，英文版加 -en 后缀
    save(sheet(states, scale, gap, len(states), "zh"), "ghost-states.png")
    save(sheet(variants, scale, gap, len(variants), "zh"), "ghost-variants.png")
    # 候选拼图只展示三个：骷髅旗、幽灵海盗（入选）、小海怪（备选，排在末尾）
    shown = [next(s for s in data["candidates"] if s["slug"] == slug) for slug in ("jolly-roger", "ghost", "kraken")]
    save(sheet(shown, scale, gap, len(shown), "zh"), "candidates.png")
    save(sheet(states, scale, gap, len(states), "en"), "ghost-states-en.png")
    # 小幽灵的 7 种工作状态
    boo_states = [s for s in data["ghost"] if s["kind"] == "boo-state"]
    save(sheet(boo_states, scale, gap, len(boo_states), "zh"), "boo-states.png")
    save(sheet(boo_states, scale, gap, len(boo_states), "en"), "boo-states-en.png")
    # 两组并列对照：小幽灵一组在前，大幽灵一组在后
    save(sheet(boo_states + states, scale, gap, len(states), "zh"), "ghost-states-both.png")
    save(sheet(boo_states + states, scale, gap, len(states), "en"), "ghost-states-both-en.png")
    save(sheet(variants, scale, gap, len(variants), "en"), "ghost-variants-en.png")
    save(sheet(shown, scale, gap, len(shown), "en"), "candidates-en.png")
    # 主图：小幽灵（mini）的第一帧，放大一倍导出，用作 README 封面
    hero = next(s for s in data["ghost"] if s["id"] == "mini")
    save(render(hero, hero["frames"][0], scale * 2), "hero.png")

    # 小幽灵的 8 个主题造型：4 列 2 行
    boos = [s for s in data["ghost"] if s["kind"] == "boo"]
    save(sheet(boos, scale, scale * 2, 4, "zh"), "boo-themes.png")
    save(sheet(boos, scale, scale * 2, 4, "en"), "boo-themes-en.png")

    # 终端预览：7 种状态首帧，直接 cat 这个文件就能在终端看到幽灵
    with open(os.path.join(OUT, "terminal-preview.txt"), "w", encoding="utf-8") as f:
        for s in states:
            f.write(f"# {s['id']}\n")
            f.write("\n".join(terminal_lines(s, s["frames"][0])) + "\n\n")
    print(f"export: {n} 帧 + 7 张带名称拼图（中英各一份）+ 主图 + 终端预览 -> assets/png（scale={scale}）")


if __name__ == "__main__":
    main()
