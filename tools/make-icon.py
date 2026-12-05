# Draws public/logo/icon-dark.svg (pixel rects) into a square PNG for the Windows app icon.
# Run from the repo root: python3 tools/make-icon.py
import re, struct, zlib
svg = open('public/logo/icon-dark.svg').read()
bg = re.search(r'<rect width="\d+" height="\d+" fill="(#[0-9a-f]{6})"', svg).group(1)
rects = re.findall(r'<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="(#[0-9a-f]{6})"/>', svg)[1:]
W = H = 512
src = 182  # icon-dark.svg is 182 x 182
scale = 2  # 364 px of art, centred
off = (W - src * scale) // 2
px = [[tuple(int(bg[i:i + 2], 16) for i in (1, 3, 5)) for _ in range(W)] for _ in range(H)]
for x, y, w, h, c in rects:
    col = tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
    for yy in range(off + int(y) * scale, off + (int(y) + int(h)) * scale):
        for xx in range(off + int(x) * scale, off + (int(x) + int(w)) * scale):
            px[yy][xx] = col
raw = b''.join(b'\x00' + bytes(v for p in row for v in p) for row in px)
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
for path in ('build/icon.png', 'public/logo/icon.png'):
    open(path, 'wb').write(png)
print('ok', len(png))
