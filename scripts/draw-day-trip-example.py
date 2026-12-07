"""Regenerate the original, text-free Aghsan example illustrations with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "public/examples/day-trip-v1"
OUTPUT.mkdir(parents=True, exist_ok=True)
W, H = 800, 480


def scene(sky="#d6eae9", ground="#48736d", night=False):
    im = Image.new("RGB", (W, H), sky)
    d = ImageDraw.Draw(im)
    d.ellipse((577, 56, 687, 166), fill="#fff1bc" if night else "#f7bd78")
    d.polygon([(0, 325), (147, 195), (282, 325), (465, 132), (662, 326),
               (800, 216), (800, 480), (0, 480)], fill="#647b99" if night else "#a5c1b4")
    d.polygon([(0, 347), (179, 274), (342, 355), (561, 247), (800, 324),
               (800, 480), (0, 480)], fill=ground)
    if night:
        for x, y in ((110, 75), (224, 120), (302, 65), (429, 106), (716, 79), (764, 148)):
            d.ellipse((x - 3, y - 3, x + 3, y + 3), fill="#f3e7c2")
    return im, d


def building(d, x, y, w, h, color, roof="#af6153"):
    d.rectangle((x, y, x + w, y + h), fill=color)
    d.polygon([(x - 10, y + 4), (x + w / 2, y - 50), (x + w + 10, y + 4)], fill=roof)
    for dx in (w * .22, w * .63):
        d.rounded_rectangle((x + dx, y + 24, x + dx + 26, y + 61), 3, fill="#345369")
    d.rectangle((x + w * .43, y + h - 46, x + w * .62, y + h), fill="#6a5a66")


def tree(d, x, y, size=1, leaf="#5d8e70"):
    d.rectangle((x - 7 * size, y - 49 * size, x + 7 * size, y), fill="#725747")
    for ox, oy, r in ((-23, -58, 28), (23, -60, 28), (0, -85, 35)):
        d.ellipse((x + (ox - r) * size, y + (oy - r) * size,
                   x + (ox + r) * size, y + (oy + r) * size), fill=leaf)


def train(d, night=False):
    d.rectangle((0, 377, 800, 480), fill="#2f4154" if night else "#466268")
    for x in range(19, 800, 39):
        d.rectangle((x, 366, x + 17, 430), fill="#8f7770")
    for y in (385, 416):
        d.line((0, y, 800, y), width=7, fill="#d2c7af")
    d.rounded_rectangle((120, 236, 704, 368), 26, fill="#d87562" if night else "#e2a04f")
    d.rounded_rectangle((137, 245, 695, 316), 18, fill="#2a465d")
    for x in (154, 225, 296, 367, 438, 509, 580):
        d.rounded_rectangle((x, 257, x + 55, 299), 6, fill="#ffdb8d" if night else "#dfefeb")
    d.rectangle((134, 331, 697, 343), fill="#fff0bd")
    for x in (170, 212, 556, 602):
        d.ellipse((x, 350, x + 30, 380), fill="#253447")


for name in ("train", "arrival", "old-town", "river", "museum", "lunch", "garden", "lookout", "return"):
    if name in ("train", "return"):
        night = name == "return"
        im, d = scene("#294661" if night else "#d7ece6", "#32465e" if night else "#658778", night)
        train(d, night)
    elif name == "arrival":
        im, d = scene("#d9e8ef")
        building(d, 227, 233, 345, 159, "#f7d097")
        d.rectangle((0, 390, 800, 480), fill="#b9aba1")
        d.ellipse((365, 202, 435, 272), fill="#fff1df", outline="#345369", width=5)
        d.line((400, 219, 400, 237, 414, 245), width=4, fill="#345369")
        for x in (139, 645):
            tree(d, x, 397, .72)
    elif name == "old-town":
        im, d = scene("#f2e3c9", "#6f8d78")
        d.polygon([(0, 382), (800, 358), (800, 480), (0, 480)], fill="#bf9a82")
        for i, (x, y, color) in enumerate(((89, 262, "#edba9a"), (249, 215, "#eed19d"),
                                            (413, 244, "#d5b8a7"), (575, 226, "#efbf96"))):
            building(d, x, y, 142, 390 - y, color, "#775967" if i % 2 else "#af6153")
        d.line((88, 444, 704, 419), fill="#d8b69b", width=7)
    elif name == "river":
        im, d = scene("#cadce5", "#6e9a80")
        d.polygon([(0, 358), (800, 313), (800, 480), (0, 480)], fill="#538eaa")
        for x, y in ((38, 414), (160, 454), (382, 407), (615, 382), (685, 450)):
            d.line((x, y, x + 85, y - 5), width=4, fill="#abcfcc")
        d.rectangle((118, 288, 640, 313), fill="#dcb497")
        for x in (137, 300, 463):
            d.arc((x, 293, x + 150, 425), 180, 360, fill="#dcb497", width=20)
        d.line((115, 278, 650, 278), fill="#725a61", width=9)
    elif name == "museum":
        im, d = scene("#d8e6e3", "#688571")
        d.rectangle((206, 225, 593, 396), fill="#c6a792")
        d.polygon([(174, 231), (400, 133), (626, 231)], fill="#f0cd9d")
        for x in range(238, 560, 73):
            d.rectangle((x, 237, x + 19, 387), fill="#f6dfb4")
        d.rectangle((188, 388, 609, 406), fill="#f6dfb4")
        d.rectangle((159, 407, 637, 426), fill="#af9583")
    elif name == "lunch":
        im = Image.new("RGB", (W, H), "#ba816a")
        d = ImageDraw.Draw(im)
        for x in range(-400, 880, 78):
            d.line((x, 0, x + 500, 480), fill="#c99075", width=4)
        d.ellipse((209, 66, 590, 445), fill="#8b655f")
        d.ellipse((202, 50, 580, 428), fill="#f2e5ce")
        d.ellipse((244, 92, 538, 386), outline="#d9c5ac", width=5)
        for x, y in ((310, 168), (358, 203), (425, 173), (333, 268), (428, 271)):
            d.ellipse((x, y, x + 59, y + 43), fill="#6f9767")
        d.rounded_rectangle((311, 205, 451, 297), 17, fill="#cf9754")
        d.line((325, 226, 432, 226), fill="#fae0a1", width=8)
        d.rounded_rectangle((640, 104, 707, 220), 12, fill="#d7e8e2")
    elif name == "garden":
        im, d = scene("#e4ebcb", "#7d9d70")
        d.polygon([(309, 480), (476, 328), (520, 327), (537, 480)], fill="#e1ba91")
        for x, y, scale in ((99, 443, 1.16), (188, 388, .75), (673, 426, 1.2), (748, 399, .84)):
            tree(d, x, y, scale, "#466f59" if x < 200 else "#5a8760")
        for x, y in ((240, 432), (290, 381), (600, 419), (620, 370), (553, 439)):
            for a, b in ((-10, 0), (10, 0), (0, -10), (0, 10)):
                d.ellipse((x + a - 7, y + b - 7, x + a + 7, y + b + 7), fill="#efbc92")
            d.ellipse((x - 7, y - 7, x + 7, y + 7), fill="#a96b76")
    else:
        im, d = scene("#eac5aa", "#536c78")
        d.polygon([(0, 430), (164, 370), (286, 401), (428, 302), (800, 377), (800, 480), (0, 480)], fill="#344e63")
        d.line((115, 334, 349, 334), fill="#e1b080", width=16)
        d.line((141, 340, 141, 414), fill="#ad816f", width=12)
        d.line((327, 340, 327, 397), fill="#ad816f", width=12)
        for x in (491, 538, 586):
            d.arc((x, 91, x + 29, 119), 197, 342, fill="#675465", width=3)
    im.save(OUTPUT / (name + ".webp"), "WEBP", quality=86, method=6)
