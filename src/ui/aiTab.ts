import qrcode from 'qrcode-generator';
import { play } from '../audio/sound';
import { streamText } from './aiRun';
import { el, pixelIcon } from './dom';

/**
 * The AI tab of Settings: a little terminal. Pick a tool or an in-game agent and it "runs" in the output pane.
 * The icons are our own pixel drawings in each tool's colours, not the tools' logos.
 */
interface Tool {
  id: string;
  name: string;
  tag: string;
  color: string;
  icon: string[];
  palette: Record<string, string>;
  lines: string[];
}

const SPARK = [
  '....cc....',
  '.c..cc..c.',
  '..c.cc.c..',
  '...cccc...',
  'cccccccccc',
  'cccccccccc',
  '...cccc...',
  '..c.cc.c..',
  '.c..cc..c.',
  '....cc....',
];
const PEAK = [
  '....bb....',
  '...bbbb...',
  '..bbppbb..',
  '..bppppb..',
  '.bppppppb.',
  '.bppvvppb.',
  'bppv..vppb',
  'bpv....vpb',
  'bv......vb',
  'v........v',
];
const BRACKETS = [
  'ww......ww',
  'w........w',
  'w..gggg..w',
  'w.g....g.w',
  'w.g.gg.g.w',
  'w.g.gg.g.w',
  'w.g....g.w',
  'w..gggg..w',
  'w........w',
  'ww......ww',
];
const WHALE = [
  '..........',
  '....bbbb..',
  '..bbbbbbb.',
  '.bbwkbbbbb',
  'bbbbbbbbbb',
  'bbbbbbbbbb',
  'bbbbbbbbb.',
  '.bbbbbbbbb',
  '..bbb..bb.',
  '..........',
];

const SHIELD = [
  '.bbbbbbbb.',
  'bttttttttb',
  'bttwwwwttb',
  'btwttttwtb',
  'btwtaatwtb',
  'btwtaatwtb',
  'bttwttwttb',
  '.bttwwttb.',
  '..bttttb..',
  '...bbbb...',
];

const LINKS: { name: string; url: string; tag: string }[] = [
  { name: 'ThreatScope', url: 'https://github.com/0xDimash/threatscope', tag: 'main project' },
  { name: 'ThreatScope DnD', url: 'https://github.com/0xDimash/threatscope-dnd', tag: 'this game' },
];

const TOOLS: Tool[] = [
  {
    id: 'threatscope',
    name: 'ThreatScope',
    tag: 'main project',
    color: '#2de2e6',
    icon: SHIELD,
    palette: { b: '#16408f', t: '#2de2e6', w: '#e8f1ff', a: '#ffb020' },
    lines: [
      '$ threatscope scan --ai',
      '> mapping rooms and weak spots',
      '> agent: risk model       [running]',
      '> agent: explainer        [running]',
      '> 4 rooms scanned, weakest found',
      'done. this game is its little sibling',
    ],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    tag: 'writes code',
    color: '#ff9a5c',
    icon: SPARK,
    palette: { c: '#ff9a5c' },
    lines: [
      '$ claude "add the limit popup"',
      '> reading src/ui/lensPanel.ts',
      '> editing 6 files',
      '> running tests...',
      'PASS  459 tests',
      'done. nothing broke (this time)',
    ],
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    tag: 'agent IDE',
    color: '#7c9cff',
    icon: PEAK,
    palette: { b: '#4f8cff', p: '#9b6bff', v: '#d56bff' },
    lines: [
      '$ agy plan "title screen editor"',
      '> agent 1: layout        [running]',
      '> agent 2: styles        [running]',
      '> agent 3: tests         [queued]',
      '> all agents finished',
      'review ready. float away.',
    ],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    tag: 'terminal agent',
    color: '#d8dee9',
    icon: BRACKETS,
    palette: { w: '#6b7280', g: '#e5e7eb' },
    lines: [
      '$ opencode',
      '> model: flash',
      '> build: rhythm board',
      '> build: rounded voxels',
      '> merged after human review',
      'ok.',
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    tag: 'models',
    color: '#4d8dff',
    icon: WHALE,
    palette: { b: '#4d8dff', w: '#e8f1ff', k: '#0a1230' },
    lines: [
      '$ opencode --model deepseek',
      '> thinking...',
      '> drafting world generator',
      '> handing over to a human',
      'diving back down.',
    ],
  },
];

const AGENTS: { id: string; name: string; lines: string[] }[] = [
  { id: 'mira', name: 'Mira', lines: ['mira > online', 'mira > "a contract for the brave"'] },
  { id: 'oracle', name: 'Oracle', lines: ['oracle > online', 'oracle > "clean 16+, dry humour"'] },
  { id: 'hacker', name: 'Bad Hacker', lines: ['bad-hacker > online', 'bad-hacker > "nice firewall. shame."'] },
  { id: 'lens', name: 'Lens', lines: ['lens > online', 'lens > scanning 4 rooms', 'lens > weakest room found'] },
  { id: 'scan', name: 'Scan agents', lines: ['scan > 3 agents running', 'scan > 3 agents done'] },
];

const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function aiTab(): HTMLElement {
  const root = el('div', 'aiterm');

  // title bar
  const bar = el('div', 'aiterm-bar');
  bar.append(el('i', 'dot r'), el('i', 'dot y'), el('i', 'dot g'), el('span', 'aiterm-title', 'threatscope ~ ai'));
  const head = el('p', 'aiterm-prompt');
  const headLine = el('span', 'typing', '');
  head.append(el('b', '', '$ '), headLine);
  streamText(headLine, 'threatscope --made-with-ai');

  // the output pane
  const out = el('div', 'aiterm-out');
  out.setAttribute('aria-live', 'polite');
  let token = 0;
  let timer = 0;
  const run = (lines: string[], color: string): void => {
    token += 1;
    const mine = token;
    window.clearTimeout(timer);
    out.replaceChildren();
    out.style.setProperty('--c', color);
    play('find');
    let i = 0;
    const next = (): void => {
      if (mine !== token || !out.isConnected || i >= lines.length) return;
      const line = el('div', 'aiterm-line', '');
      out.appendChild(line);
      streamText(line, lines[i]);
      if (/^(PASS|done|ok|review|diving|merged)/i.test(lines[i]) || lines[i].includes('finished')) line.classList.add('good');
      i += 1;
      timer = window.setTimeout(next, reduced() ? 0 : 420);
    };
    next();
  };
  const idle = el('div', 'aiterm-line dim', '> pick a tool or an agent_');
  out.appendChild(idle);

  // tools
  const grid = el('div', 'aiterm-tools');
  const cards: HTMLButtonElement[] = [];
  const pick = (card: HTMLButtonElement): void => {
    for (const c of cards) c.classList.toggle('on', c === card);
  };
  TOOLS.forEach((tool, i) => {
    const card = el('button', 'aiterm-card');
    card.type = 'button';
    card.style.setProperty('--c', tool.color);
    card.style.setProperty('--i', String(i));
    const icon = pixelIcon(tool.icon, tool.palette, 5);
    icon.classList.add('aiterm-icon');
    const name = el('b', '', tool.name);
    const tag = el('span', 'aiterm-tag', tool.tag);
    const tick = el('i', 'aiterm-status');
    card.append(icon, name, tag, tick);
    card.addEventListener('click', () => {
      pick(card);
      run(tool.lines, tool.color);
    });
    cards.push(card);
    grid.appendChild(card);
  });

  // in-game agents
  const agentRow = el('div', 'aiterm-agents');
  agentRow.append(el('span', 'aiterm-label', 'in the game'));
  for (const a of AGENTS) {
    const chip = el('button', 'aiterm-agent');
    chip.type = 'button';
    chip.append(el('i', 'live'), document.createTextNode(a.name));
    chip.addEventListener('click', () => {
      pick(null as unknown as HTMLButtonElement);
      run(a.lines, '#2de2e6');
    });
    agentRow.appendChild(chip);
  }

  // the team
  const team = el('button', 'aiterm-team');
  team.type = 'button';
  team.append(el('span', 'aiterm-spark', '✦'), el('b', '', 'Pazun'), el('span', '', '+'), el('b', '', 'Dimash'));
  team.addEventListener('click', () => {
    pick(null as unknown as HTMLButtonElement);
    run(['$ git log --author="Pazun, Dimash"', '> design, code, voxels, UI', '> AI helped. humans decided.', 'done. made by Pazun + Dimash'], '#ffb020');
    team.classList.remove('pop');
    void team.offsetWidth;
    team.classList.add('pop');
  });

  // links and QR codes to the GitHub repos
  const links = el('div', 'aiterm-links');
  for (const l of LINKS) {
    const qr = qrcode(0, 'M');
    qr.addData(l.url);
    qr.make();
    const n = qr.getModuleCount();
    const cell = 5;
    const quiet = 2;
    const canvas = el('canvas', 'aiterm-qr');
    canvas.width = canvas.height = (n + quiet * 2) * cell;
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#0a1230';
      for (let y = 0; y < n; y += 1) {
        for (let x = 0; x < n; x += 1) {
          if (qr.isDark(y, x)) g.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
        }
      }
    }
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `QR code: ${l.url}`);
    const a = el('a', 'aiterm-link', l.url.replace('https://', ''));
    a.href = l.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const box = el('div', 'aiterm-linkbox');
    box.append(canvas, el('b', '', l.name), el('span', 'aiterm-tag', l.tag), a);
    links.appendChild(box);
  }

  root.append(bar, head, grid, agentRow, out, links, team);
  return root;
}
