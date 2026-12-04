/** Tiny DOM helpers shared by every screen. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `btn ${cls}`.trim(), label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** A full-screen layer on top of the 3D canvas. Returns the layer and a remover. */
export function layer(root: HTMLElement, cls: string): { node: HTMLDivElement; hide(): void } {
  const node = el('div', `layer ${cls}`);
  root.appendChild(node);
  return { node, hide: () => node.remove() };
}

/** Pixel art from strings: one char = one square pixel. */
export function pixelIcon(rows: string[], palette: Record<string, string>, px = 6): HTMLCanvasElement {
  const c = el('canvas', 'pixel-icon');
  c.width = rows[0].length * px;
  c.height = rows.length * px;
  const g = c.getContext('2d');
  if (g) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const color = palette[ch];
        if (!color) return;
        g.fillStyle = color;
        g.fillRect(x * px, y * px, px, px);
      });
    });
  }
  return c;
}

export const ICONS = {
  // magnifier = FIND
  find: [
    '..tttt....',
    '.t....t...',
    't......t..',
    't......t..',
    't......t..',
    '.t....t...',
    '..tttt.a..',
    '......aa..',
    '.......aa.',
    '........aa',
  ],
  // shield with check = FIX
  fix: [
    '.bbbbbbbb.',
    'bttttttttb',
    'bttttttwtb',
    'btttttwttb',
    'bwtttwtttb',
    'btwtwttttb',
    'bttwtttttb',
    '.bttttttb.',
    '..bttttb..',
    '...bbbb...',
  ],
  // arrow up with star = LEVEL UP
  level: [
    '....aa....',
    '...aaaa...',
    '..aaaaaa..',
    '.aaaaaaaa.',
    'aaa.aa.aaa',
    '....aa....',
    '....aa....',
    '....aa....',
    '..vvvvvv..',
    '..vvvvvv..',
  ],
  token: ['...tt...', '..tttt..', '.tttwtt.', 'ttttwttt', '.tttttt.', '..tttt..', '...tt...', '........'],
  trust: ['.rr..rr.', 'rrrrrrrr', 'rrwrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'],
  gold: ['..aaaa..', '.aaaaaa.', 'aaakkaaa', 'aaakkaaa', 'aaakkaaa', 'aaakkaaa', '.aaaaaa.', '..aaaa..'],
  greed: ['...v....', '..vv.v..', '..vvvv..', '.vvvvvv.', 'vvvwvvv.', 'vvvvvvvv', '.vvvvvv.', '..vvvv..'],
  star: ['...aa...', '...aa...', 'aaaaaaaa', '.aaaaaa.', '..aaaa..', '..aa.aa.', '.aa...aa', '........'],
  door: ['.bbbbbb.', 'bttttttb', 'bttttttb', 'bttttatb', 'bttttttb', 'bttttttb', 'bttttttb', 'bbbbbbbb'],
  gear: ['...tt...', '.t.tt.t.', '..tttt..', 'tttwwttt', 'tttwwttt', '..tttt..', '.t.tt.t.', '...tt...'],
  eye: ['........', '..tttt..', '.tt..tt.', 'tt.ww.tt', 'tt.ww.tt', '.tt..tt.', '..tttt..', '........'],
} as const;

export const ICON_COLORS: Record<string, string> = {
  t: '#2de2e6',
  a: '#ffb020',
  b: '#16408f',
  v: '#8b5cf6',
  w: '#e8f1ff',
  r: '#ff5c7a',
  k: '#8a5a00',
};

/** A small icon with a hover/screen-reader label and an optional number or text next to it. */
export function iconStat(icon: keyof typeof ICONS, label: string, value?: string | number): HTMLElement {
  const n = el('span', 'istat');
  n.title = label;
  n.setAttribute('aria-label', value === undefined ? label : `${label}: ${value}`);
  const c = pixelIcon([...ICONS[icon]], ICON_COLORS, 3);
  c.classList.add('mini');
  n.appendChild(c);
  if (value !== undefined) n.appendChild(el('b', '', String(value)));
  return n;
}
