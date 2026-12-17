"""Gera as expressões do Mestre a partir de art/raw/mestre-v4.png (edição de pixel à mão, sem IA)."""
from pathlib import Path
from PIL import Image

RAW = Path('art/raw'); OUT = Path('client/public/art/ponte')
base = Image.open(RAW / 'mestre-v4.png').convert('RGBA')
SK = (252, 216, 187, 255)
C = {'L': (45, 25, 20, 255), 'I': (92, 52, 30, 255), 'W': (250, 246, 240, 255), 'H': (255, 255, 255, 255),
     'M': (70, 25, 25, 255), 'T': (200, 70, 70, 255), 'D': (255, 255, 255, 255), '#': (55, 30, 22, 255)}


def clear(px, x0, y0, x1, y1, thr=560):
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = px[x, y]
            if p[3] and sum(p[:3]) < thr:
                px[x, y] = SK


def stamp(px, art, x, y):
    for dy, row in enumerate(art):
        for dx, c in enumerate(row):
            if c != '.':
                px[x + dx, y + dy] = C[c]


EYE = {
    'normal': ["..LLLL..", ".LLLLLL.", ".WIIHIW.", "..IIII.."],
    'sono': ["........", ".LLLLLL.", ".LLLLLL.", "..IIII.."],
    'surpreso': ["..LLLL..", ".L.WW.L.", ".WIIHIW.", ".WIIIIW.", "..LLLL.."],
    'rindo': ["........", "..LLLL..", ".L....L.", "........"],
    'bravo': ["........", ".LLLLLL.", ".WIIHIW.", "..IIII.."],
}
BROW = {  # (esquerda, direita), 10 px de largura
    'normal': (["..########", ".#........"], ["########..", "........#."]),
    'alto': (["..########", "#........."], ["########..", ".........#"]),
    'bravo': (["##........", "..####....", "......####"], ["........##", "....####..", "####......"]),
    'malicia': (["..########", ".#........"], ["......####", "..####....", "##........"]),
}
MOUTH = {
    'neutro': ["MM.........MM", "..MMMMMMMMM.."],
    'fala_a': ["....MMMMM....", "...MMMMMMM...", "....MTTTM....", ".....MMM....."],
    'fala_b': ["...MMMMMMM...", "..MDDDDDDDM..", "..MMMMMMMMM..", "..MMTTTTTMM..", "...MMMMMMM..."],
    'o': [".....MMM.....", "....M...M....", "....M.T.M....", ".....MMM....."],
    'riso': ["..MMMMMMMMM..", "..MDDDDDDDM..", "...MMTTTMM...", "....MMMMM...."],
    'bravo': ["....MMMMM....", "..MM.....MM..", "MM.........MM"],
    'sorrisinho': ["...........MM", ".M.MMMMMMMMM.", "MM..........."],
}
FACES = {  # nome: olho, sobrancelha, boca
    'neutro': ('normal', 'normal', 'neutro'),
    'fala-a': ('normal', 'normal', 'fala_a'),
    'fala-b': ('normal', 'alto', 'fala_b'),
    'sono': ('sono', 'normal', 'neutro'),
    'surpreso': ('surpreso', 'alto', 'o'),
    'rindo': ('rindo', 'alto', 'riso'),
    'bravo': ('bravo', 'bravo', 'bravo'),
    'malicia': ('bravo', 'malicia', 'sorrisinho'),
}

out = {}
for name, (e, b, m) in FACES.items():
    im = base.copy(); px = im.load()
    clear(px, 44, 37, 86, 43, thr=300)  # sobrancelhas
    clear(px, 44, 43, 86, 51)  # olhos
    clear(px, 54, 58, 76, 66)  # boca
    bl, br = BROW[b]; stamp(px, bl, 47, 39); stamp(px, br, 71, 39)
    ea = EYE[e]; dy = 1 if len(ea) > 4 else 0
    stamp(px, ea, 46, 45 - dy); stamp(px, ea, 71, 45 - dy)
    stamp(px, MOUTH[m], 58, 59)
    im = im.crop(im.getbbox())
    im.save(OUT / f'mestre-{name}.png'); out[name] = im

z = Image.new('RGBA', (len(out) * 72, 48), (30, 40, 70, 255))
for i, im in enumerate(out.values()):
    z.alpha_composite(im.crop((32, 17, 100, 61)), (i * 72 + 2, 2))
z.resize((z.width * 4, z.height * 4), Image.NEAREST).save(RAW / 'mestre-faces-zoom.png')
print(list(out))
