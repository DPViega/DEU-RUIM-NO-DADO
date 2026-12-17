"""Exporta a arte aprovada da ponte para client/public/art/ponte (sprites recortados) e gera manifest.json."""
import json
from pathlib import Path
from PIL import Image

RAW = Path('art/raw'); OUT = Path('client/public/art/ponte'); OUT.mkdir(parents=True, exist_ok=True)
SPRITES = {  # nome final: (arquivo bruto, altura em px da cena 400x224)
    'pato-calmo': ('pato-ref-sem-fundo.png', 110),
    'pato-curioso': ('pato-curioso-v2.png', 110),
    'pato-furioso': ('pato-furioso-v1.png', 110),
    'grik': ('heroi-grik-v2.png', 52),
    'bramble': ('heroi-bramble-v2.png', 66),
    'pipsqueak': ('heroi-pipsqueak-v2.png', 52),
    'bloop': ('heroi-bloop-v2.png', 52),
    'pescador': ('pescador-v1.png', 56),
    'barraca': ('barraca-peixe-v1.png', 64),
}
man = {'scene': {'w': 400, 'h': 224, 'deck': 166}, 'sprites': {}}
Image.open(RAW / 'ponte-base-v3.png').convert('RGB').save(OUT / 'fundo.png')
for name, (src, h) in SPRITES.items():
    im = Image.open(RAW / src).convert('RGBA')
    if src.startswith('pato-ref'):  # JPEG original: limpa semitransparência da borda
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a and r > 225 and g > 225 and b > 225 and (x < 3 or y < 3): px[x, y] = (0, 0, 0, 0)
    im = im.crop(im.getbbox())
    w = round(im.width * h / im.height)
    im.resize((w, h), Image.NEAREST).save(OUT / f'{name}.png')
    man['sprites'][name] = {'w': w, 'h': h}
(OUT / 'manifest.json').write_text(json.dumps(man, indent=2))
print(json.dumps(man['sprites']))
