// ThreatScope DnD voice-recording bot. No dependencies, Node 18+.
// Sends one line at a time; you reply with a voice message; the bot saves it as <id>.<lang>.ogg.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// --- tiny .env loader (no dotenv needed) ---
const envFile = path.join(here, '.env');
if (fs.existsSync(envFile)) {
  for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !raw.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const TOKEN = process.env.BOT_TOKEN;
if (!TOKEN) {
  console.error('BOT_TOKEN is empty. Open tools/voice-bot/.env and paste the BotFather token after BOT_TOKEN=');
  process.exit(1);
}
const AUDIO_DIR = path.resolve(process.env.AUDIO_DIR || path.join(here, '../../public/audio'));
const STATE_FILE = path.join(here, 'state.json');
const LINES = JSON.parse(fs.readFileSync(path.join(here, 'lines.json'), 'utf8'));
const VOICES = {
  orc: ['Oracle', 'dry, warm, a little campy, slow on the punchline'],
  bh: ['Bad Hacker', 'smug, low, quiet, never shouts'],
  brk: ['Broker', 'fast, oily, friendly salesman'],
  lens: ['Lens', 'calm, clean, a little robotic'],
};
const LANGS = { en: 'English', ru: 'Русский', kk: 'Қазақша' };

// --- state: owner lock + per-chat position ---
let state = { owner: null, chats: {} };
try { state = { ...state, ...JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) }; } catch {}
const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
const allowed = (process.env.ALLOWED_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const chatOf = id => (state.chats[id] ||= { lang: 'en', voice: 'all', prio: 3, cur: null });

// --- Telegram API ---
const API = `https://api.telegram.org/bot${TOKEN}/`;
async function tg(method, params = {}) {
  const r = await fetch(API + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}
const say = (chat, text, extra = {}) => tg('sendMessage', { chat_id: chat, text, ...extra }).catch(e => console.error(e.message));

// --- script helpers ---
const fileFor = (c, l) => path.join(AUDIO_DIR, c.lang, `${l.id}.${c.lang}.ogg`);
const hasAudio = (c, l) => fs.existsSync(fileFor(c, l)) || ['.mp3', '.m4a', '.oga', '.wav'].some(e => fs.existsSync(fileFor(c, l).replace(/\.ogg$/, e)));
const list = c => LINES.filter(l => (c.voice === 'all' || l.id.startsWith(c.voice + '_')) && l.p <= c.prio);
function firstMissing(c, fromIdx = 0, skipSelf = false) {
  const L = list(c);
  for (let k = 0; k < L.length; k++) {
    const l = L[(fromIdx + k) % L.length];
    if (skipSelf && l.id === c.cur) continue;
    if (!hasAudio(c, l)) return l;
  }
  return null;
}
const posOf = c => Math.max(0, list(c).findIndex(l => l.id === c.cur));
const progress = c => { const L = list(c); return `${L.filter(l => hasAudio(c, l)).length}/${L.length}`; };

async function sendLine(chat, c) {
  const L = list(c);
  const l = L.find(x => x.id === c.cur);
  if (!l) return say(chat, 'No lines match this filter. Use /voice all and /priority 3.');
  const pre = l.id.split('_')[0];
  const redo = hasAudio(c, l) ? '  (already recorded, a new voice message will replace it)' : '';
  save();
  await say(chat,
    `🎙 ${LANGS[c.lang]} · ${VOICES[pre][0]} · P${l.p} · done ${progress(c)}\n${l.id} · ${l.sec}${redo}\n\n` +
    `${l[c.lang]}\n\nStyle: ${VOICES[pre][1]}.\nReply with a voice message.`,
    { reply_markup: { inline_keyboard: [[{ text: '⏮ Back', callback_data: 'back' }, { text: '⏭ Skip', callback_data: 'skip' }]] } });
}
async function start(chat, c) {
  const m = firstMissing(c, 0);
  if (!m) { c.cur = list(c)[0]?.id ?? null; save(); return say(chat, `All lines in this filter are recorded (${progress(c)}). 🎉 Use /goto <id> to redo one.`); }
  c.cur = m.id; return sendLine(chat, c);
}

const HELP = `Voice recording bot
1. Pick a language: /lang en, /lang ru or /lang kk
2. Read the line I send and reply with a voice message
3. I save it and send the next line

/voice orc|bh|brk|lens|all  (filter by voice)
/priority 1|2|3  (1 = must-have lines only)
/all  (all voices, all priorities, jump to the first missing line)
/skip  /back  /goto <id>  /status  /missing`;

async function onMessage(msg) {
  const chat = msg.chat.id, uid = String(msg.from?.id);
  // access control
  if (allowed.length ? !allowed.includes(uid) : (state.owner && state.owner !== uid)) return say(chat, 'This is a private recording bot.');
  if (!allowed.length && !state.owner) { state.owner = uid; save(); console.log('Owner locked to Telegram user', uid); }
  const c = chatOf(chat);

  if (msg.voice || msg.audio) {
    const l = list(c).find(x => x.id === c.cur);
    if (!l) return say(chat, 'Send /start first.');
    const media = msg.voice || msg.audio;
    try {
      const f = await tg('getFile', { file_id: media.file_id });
      let ext = path.extname(f.file_path) || '.ogg'; if (ext === '.oga') ext = '.ogg';
      const dest = fileFor(c, l).replace(/\.ogg$/, ext);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`);
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      console.log('saved', path.relative(AUDIO_DIR, dest), `${media.duration ?? '?'}s`);
      await say(chat, `✅ Saved ${path.basename(dest)} (${media.duration ?? '?'} s)`);
    } catch (e) { return say(chat, `Could not save: ${e.message}`); }
    const n = firstMissing(c, posOf(c) + 1, true);
    if (!n) { return say(chat, `All lines in this filter are recorded (${progress(c)}). 🎉`); }
    c.cur = n.id; return sendLine(chat, c);
  }

  const [cmd, arg] = (msg.text || '').trim().split(/\s+/);
  switch (cmd.replace(/@.*/, '')) {
    case '/start': case '/help': await say(chat, HELP); return say(chat, 'Choose a language:', { reply_markup: { inline_keyboard: [Object.entries(LANGS).map(([k, v]) => ({ text: v, callback_data: 'lang:' + k }))] } });
    case '/lang': if (!LANGS[arg]) return say(chat, 'Use /lang en, /lang ru or /lang kk'); c.lang = arg; return start(chat, c);
    case '/voice': if (arg !== 'all' && !VOICES[arg]) return say(chat, 'Use /voice orc, bh, brk, lens or all'); c.voice = arg; return start(chat, c);
    case '/priority': if (!['1', '2', '3'].includes(arg)) return say(chat, 'Use /priority 1, 2 or 3'); c.prio = +arg; return start(chat, c);
    case '/goto': { const l = LINES.find(x => x.id === arg); if (!l) return say(chat, 'Unknown id. Use /missing to list ids.'); c.cur = l.id; c.voice = 'all'; c.prio = 3; return sendLine(chat, c); }
    case '/all': c.voice = 'all'; c.prio = 3; return start(chat, c);
    case '/skip': return skip(chat, c);
    case '/back': return back(chat, c);
    case '/status': { const parts = Object.keys(LANGS).map(k => { const cc = { ...c, lang: k }; return `${LANGS[k]}: ${progress(cc)}`; }); return say(chat, `Recorded (current filter)\n${parts.join('\n')}\nFiles: ${AUDIO_DIR}`); }
    case '/missing': { const ids = list(c).filter(l => !hasAudio(c, l)).map(l => l.id); return say(chat, ids.length ? `Missing in ${LANGS[c.lang]} (${ids.length}):\n${ids.join('\n')}`.slice(0, 4000) : 'Nothing missing.'); }
    default: return say(chat, 'Send a voice message to record the current line, or /help.');
  }
}
async function skip(chat, c) { const n = firstMissing(c, posOf(c) + 1, true); if (!n) return say(chat, 'No other missing lines.'); c.cur = n.id; return sendLine(chat, c); }
async function back(chat, c) { const L = list(c); if (!L.length) return; c.cur = L[(posOf(c) - 1 + L.length) % L.length].id; return sendLine(chat, c); }

async function onCallback(q) {
  const chat = q.message.chat.id, uid = String(q.from.id);
  tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (allowed.length ? !allowed.includes(uid) : state.owner !== uid) return;
  const c = chatOf(chat);
  if (q.data.startsWith('lang:')) { c.lang = q.data.slice(5); return start(chat, c); }
  if (q.data === 'skip') return skip(chat, c);
  if (q.data === 'back') return back(chat, c);
}

// --- long polling loop ---
const me = await tg('getMe').catch(e => { console.error('Token rejected by Telegram:', e.message); process.exit(1); });
console.log(`Bot @${me.username} is running. Saving audio to ${AUDIO_DIR}\nOpen Telegram, find @${me.username} and send /start. Ctrl+C to stop.`);
let offset = 0;
for (;;) {
  try {
    const ups = await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] });
    for (const u of ups) {
      offset = u.update_id + 1;
      try { if (u.message) await onMessage(u.message); else if (u.callback_query) await onCallback(u.callback_query); }
      catch (e) { console.error('handler error:', e.message); }
    }
  } catch (e) { console.error('poll error:', e.message); await new Promise(r => setTimeout(r, 3000)); }
}
