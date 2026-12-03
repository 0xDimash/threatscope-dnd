# DESIGN v2 — "ThreatScope DnD" — Dungeon Game Jam SU 2026

Status: DRAFT v2 for approval (replaces v1, the Monopoly-style board). Nothing is built until you approve.
Updated: 2026-12-03 (timer started ~14:00; stop-code ~14:00 on 2026-12-05, exact times unconfirmed).
Team: Pazun (design, front-end, art, trailer, marketing) and Dimash (cybersecurity, game logic, AI).

## 1. One-liner and the 30-second explanation

**ThreatScope DnD: a voxel fantasy adventure where you are a good hacker who finds weak spots in
companies before the bad hackers do. Level up, learn AI skills, beware their curses.**

What a new player must understand in 30 seconds (this is the on-screen intro, 3 big pictures):
1. **FIND** — companies are dungeons. Walk in, roll the dice, find weak spots.
2. **FIX** — tell the company (report it). Good hackers get trust, XP and skills.
3. **LEVEL UP** — grow your hero. AI skills are powerful, but they come with curses.

Plain words only. In the UI we say "company", "weak spot", "bad hacker", "good hacker",
"shield", "skill". Technical names (vulnerability, MFA, ransomware) appear as small
"Real world" tags next to the plain word, which is where the teaching happens.

Tagline for the pitch: **"Hack the bad guys. Fix the weak spots. Level up your hero."**

### The world rule: magic IS AI (this ties the whole game to the theme)
In this fantasy world, **magic works like AI**, and everything magical in the game follows it:

| Fantasy | AI meaning in the game |
|---|---|
| **Spell** | a prompt you give an AI: you pick a spell scroll, or type your own words |
| **Mana** | **Tokens**: each spell costs 1 Token (3 per room, refill when you rest) |
| **Spellbook** | the skill tree: each AI spell is a model that you train and upgrade |
| **Familiar** | the Oracle, an AI companion that answers your questions |
| **Spell backfire** | a **curse**: the real failure of AI (made-up answers, leaks, being tricked) |
| **Warding** | **Guard Runes**: human habits (double-check, strong passwords) that make AI magic safe |
| **Enchanted item** | **ThreatScope Lens**, an AI eye that reads a company's signals and explains them |

Message in one line: **"AI magic is powerful, so learn it with Guard Runes."**
The player never meets magic that is not AI.

## 2. Intent

Theme: "Magic of AI in a fantasy world". We adapt the modern AI tabletop RPG into a digital
adventure: build a character, explore fantasy worlds, roll virtual dice, with an AI Game Master.
Cybersecurity is the subject, and the game teaches it by playing. ThreatScope, our diploma
product, is placed inside the game as the hero's magic item, so players meet the real tool.

Goals
- Understandable in 30 seconds by a non-technical person (the marketer test).
- A 3-minute pitch demo and a 40-second hands-on for the professionals (see section 10).
- AI is load-bearing: the dungeons, the mentor and the bad hacker are AI-driven.
- Teaches real cybersecurity habits, and ends with "what you can do tomorrow".
- Nomination targets: AI Master / Worldbreaker, Best Visuals (voxel + ThreatScope glow),
  Innovation (teaching game with AI curses), Best Narrative (good hacker's story).

Non-goals: multiplayer, accounts, a backend server, real exploit instructions, mobile.

Anti-goals (failure even if it technically works)
- A lecture with dice. Fun first, teaching in the loop.
- Needing internet or an API key to demo.
- Looking like an ad. ThreatScope is a quiet, useful item, with one clear end-screen mention.
- Teaching anyone to attack real systems.

### Ethics line (decided, it matters for the jury and for teaching)
- All targets are **fictional companies** that **hire** you (authorized tests, like a bug bounty).
- No real exploit steps, no real tool commands, no real targets. Weak spots are taught as
  "what is wrong and how to fix it", never "how to break in".
- "Grey hat" is the temptation, not the job: the Auction lets you sell a weak spot for gold
  instead of reporting it. That is the moral choice and it has consequences (section 5.4).
  The ending teaches responsible disclosure.

## 3. Constraints (rules, slides, organizers)

| Item | Rule |
|---|---|
| Dev window | 48h, ~14:00 Thu Dec 3 to ~14:00 Sat Dec 5 |
| Platform | PC / Windows, rating 16+ |
| Secret words | at least 3 of 10, explicit in gameplay or mechanics (NPC dialogue mention does not count) |
| Pre-made work | up to 50%, must be stated in the documentation |
| AI tools | unrestricted |
| Stop-code (~14:00 Sat) | Windows .exe on itch.io (open download) + source, build, README on public GitHub (public until Dec 20) + Google Form 1 |
| By 23:59 Sat | Presentation (PPTX/PDF) or trailer (MP4) via Google Form 2; without it, no stage defense |
| Report | .doc/.docx/.pdf with 5–15 screenshots, tech list, every external asset with author and license |
| Presence | at least one person at the workstation at all times; university closed at night |
| Languages (our decision) | **English, Kazakh, Russian**, switchable in the first screen |

Secret words: Жертва/Құрбан, Наследник/Мұрагер, Алиби, Рикошет, Свидетель/Куәгер, Инкубатор,
Дешифровка/Шифрды ашу, Аукцион, Флюгер/Желбағар, Алгоритм.

## 4. Approaches considered

1. **AI Game Master adventure: character, skill tree, company dungeons (CHOSEN).** Closest to the
   D&D theme, teaches by playing, ThreatScope fits as an item.
2. Monopoly-style board with cyber properties (v1). Dropped: harder to explain in 30 seconds and
   a weaker fit for "build a character".
3. Pure AI duel, or a fully generated world. Too thin or too risky for two people in 48h.

Chosen by the team on 2026-12-03.

## 5. Game design

### 5.1 The hero
- Build in 20 seconds: name, voxel look (3 skin/hair/color picks), **class** (pick 1 of 3):
  - **Guardian** (strong at fixing: Protect branch bonus)
  - **Scout** (strong at finding: Detect branch bonus)
  - **Analyst** (strong at AI skills: AI branch bonus, fewer curse triggers)
- 3 stats: **Focus**, **Insight**, **Grit**. Roll d20 + stat + skill bonus against a difficulty.
- Story: you are a good hacker who wants to become a **Dungeon Master** (the top rank). Ranks:
  Apprentice (L1) → Scout (L3) → Warden (L5) → Dungeon Master (L8+). The title is your goal
  and your progress bar.
- The AI Game Master is a separate character, the **Oracle**: a campy, leather-clad mentor with
  dry humor (the "Dungeon Master" meme energy, original art and clean 16+ jokes, no real likeness,
  no original meme assets). It narrates, gives hints and explains each lesson.

### 5.2 Core loop (one dungeon = one company, 3 to 5 minutes)
1. **Contract:** a company hires you (AI-generated: name, what it does, worry). One screen.
2. **Walk in** (voxel dungeon, 4 rooms): Reception, Server Room, Data Vault, Office Network.
3. **Search:** in each room, press **Roll**. d20 + Detect skills vs difficulty finds a weak
   spot (shown as a glowing crack). Dice are visible and animated.
4. **Decide on each weak spot:**
   - **Report it** → XP, Trust, a lesson card, the company gets safer.
   - **Sell it at the Auction** → fast gold, but Greed goes up and a Bad Hacker gets the weak spot.
5. **Boss:** at the end a **Bad Hacker** attacks the company. If you sold weak spots, the
   attack starts there and **ricochets** from system to system (arcs on the map). You defend
   by playing skill cards. If you reported everything, the attack fails early.
6. **Rewards:** level up, 1 skill point, a chest with a skill scroll, a "Real world" summary.

### 5.3 Skills and levels (the skill tree)
Two parts of the tree (voxel icons, plain names, real term in small text):
- **Spellbook (AI magic, all spells cost Tokens):**
  - *Seeing school:* AI Scout (finds weak spots fast), Log Reader AI (reads signals), Phish Spotter AI, **ThreatScope Lens** (see 5.5).
  - *Doing school:* AI Auto-Fixer (repairs by itself), AI Copilot (speeds work), Voice Helper (calls for you).
  - *Asking school:* AI Oracle (free hints and answers about the dungeon).
- **Guard Runes (human habits, free to use, always on):** Strong Passwords, 2-Step Login (MFA),
  Patch Master (updates), Backup Shield (backups), plus the cure runes in the curse table below.

Spells are powerful and use Tokens. Runes are cheap and make spells safe. Great heroes use both.

Skills cost 1 point, need the previous skill in the branch, and some need a level.
Skills drop as **scrolls** in dungeon chests, so exploring unlocks branches.

**Curses (negative skills): every AI skill comes with a built-in weakness.** This is how the game
shows the threats of the modern AI world. Curses are visible and can be triggered by a dice roll:

| AI skill (power) | Its curse (weakness) | Real-world threat | Cure (a Protect/Detect skill) |
|---|---|---|---|
| AI Scout (finds spots fast) | **Hallucination**: sometimes reports a spot that is not real | AI making things up | Double-Check |
| AI Auto-Fixer (fixes alone) | **Over-trust**: may break a working system | blind trust in AI | Human Review |
| AI Oracle (hints) | **Prompt Trick**: bad text can steer the Oracle | prompt injection | Input Filter |
| AI Copilot (speeds work) | **Data Leak**: secrets slip into the AI | shadow AI / leaks | Data Rules |
| Voice Helper | **Deepfake Weakness**: a fake voice fools you | deepfake scams | Call-Back Rule |

Rules: a curse triggers on low dice. Triggering costs Trust or XP, and the Oracle explains the
real threat in one sentence. Learning the cure removes it. Players learn "AI is powerful and
risky" by feeling it. **Combos:** two skills together give a bonus (for example Scanner + AI Scout =
Auto-Recon, Backup Shield + Patch Master = Safe Rebuild).

Levels 1 to 8 in the game (3 reachable in the demo). XP from finds, reports, defenses and lessons.

### 5.4 Grey-hat choice: report or sell (Аукцион)
- At the **Auction** tab, rival AI bidders (shady brokers with personalities) bid on your weak spot.
- Gold buys skills faster. But the bidder becomes the Bad Hacker of that company, and the boss
  fight uses *your* weak spot. The Oracle shows "you sold it, now it hurts".
- Reporting is slower but gives Trust, which unlocks better contracts and the Dungeon Master rank.
- Teaching point: responsible disclosure. Short, funny, memorable.

### 5.5 ThreatScope inside the game: the AI eye (product placement, tastefully)
- **In the story, the ThreatScope Lens is an AI artifact:** an enchanted eye that reads a
  company's signals and shows them as glowing arcs and risk numbers (spell cost: 1 Token). It is
  the hero's most important spell, in the Seeing school. Unlocked at level 2 (inside the demo).
- **Ask the Lens (the AI part):** with the Lens active the player can ask in their own words,
  "where is the attack coming from?" or "which room is the weakest?". The AI answers from the
  game's real state (the facts are passed to it, so it cannot invent rooms or numbers).
  It points at the arcs while it explains. This is the moment that sells "AI + ThreatScope".
- The Lens is also the dungeon's ThreatScope 3D view (arcs, asset glow, a risk number per room).
- **Curse for the Lens too:** if the player trusts it blindly, it can be fooled by a faked signal
  (a decoy the Bad Hacker plants). Cure: Double-Check rune. This keeps the "AI is useful but risky"
  message and makes the Lens a game piece, not an ad.
- **Truth rule for the "Real world" button:** it says what ThreatScope does *today* (reads security
  logs, shows attacks in 3D, scores risk). We checked the repo: ThreatScope has no AI features
  today. So AI explanations appear in the real-world card only as "the next step we are building",
  labeled as such. In the game itself the Lens is fiction, and fiction can be AI.
- **End screen:** "You learned 5 habits. ThreatScope shows them live" + link/QR to the project.
- The visual DNA is ThreatScope: dark scene, glow, bloom, arcs, HUD (reused code, listed in ASSETS.md).

### 5.6 What it teaches (Dimash owns the content, 1 sentence + 1 fix each)
Weak passwords, no 2-step login, old software (patching), phishing, no backups, open data,
too many admin rights, AI mistakes and leaks. Every weak spot has: plain description, real name,
how a bad hacker uses it (one sentence, no steps), and how to fix it. The end screen gives a
"5 habits for tomorrow" list.

### 5.7 Voxel look (easy but good)
- Everything is built from cubes in code: hero, enemies, rooms, props. **No external art files.**
  That is fast and it avoids license risk.
- Three.js `InstancedMesh` cubes, a small palette taken from ThreatScope (dark blue, teal, violet,
  amber, red), bloom for glow. Low camera angle with a slow orbit.
- 3 hero classes, ~6 enemy models (Phishing Bat, Ransomware Golem, Password Goblin, Bad Hacker
  boss), 4 room kits, UI in pixel style (the slides use pixel art too).

### 5.8 Languages
- UI strings in `en.json`, `kk.json`, `ru.json`, chosen on screen one. The AI is told the language
  in every prompt. The fallback cache is generated in all 3 languages in advance and reviewed
  by us for Kazakh quality. Fonts must cover Kazakh letters (ә, ғ, қ, ң, ө, ұ, ү, һ, і).

## 6. AI roles (AI-first)
1. **Contract and dungeon generator:** creates a fictional company, its worry, 3–5 hidden weak
   spots mapped to our weak-spot catalog, and flavor. The catalog is fixed (Dimash writes it), so the
   AI creates *combinations and story*, and the game controls the facts.
2. **Oracle (mentor and narrator):** persona, short plain-language lines, explains lessons and curses.
3. **Bad Hacker (boss):** chooses the next attack step from the allowed attack chain, adapts to your
   defenses, returns a legal move as JSON.
4. **Lens explainer ("Ask the Lens"):** answers the player's question using only the facts the game
   passes in (rooms, weak spots found, current arcs), in the chosen language, and returns which arcs
   or rooms to highlight. Fallback: canned answers built from the same facts.
5. **Spell caster (every AI spell):** when the player casts an AI spell, the effect text and the
   result flavor come from the AI, while the numbers come from the dice and the rules code.
6. **Judge (optional power-up):** the player may type a fix in their own words ("turn on 2-step login
   for admins"); the AI maps it to a skill/shield and returns {matches[], quality, comment}.
   If it fails, buttons still work.

Reliability: JSON schema output, validate and clamp, 6 s timeout, retry once, then fallback to the
**offline cache** (pre-generated: ~12 companies × 3 languages, boss lines, oracle lines) and a
deterministic judge. The game must be fully playable offline. API key lives in a Settings screen
and the Electron user config, never in the repo or the build. For the demo we use our own key.

## 7. Secret words as real mechanics

| Word | Mechanic | Tier |
|---|---|---|
| **Алгоритм / Алгоритм** | Boss fight: you build a short **response algorithm** (detect → block → fix → recover) from skill cards; order and fit change the result | MUST |
| **Аукцион / Аукцион** | Sell or report a weak spot (5.4) | MUST |
| **Дешифровка / Шифрды ашу** | Vault door: a short cipher mini-game with AI hints | MUST |
| **Рикошет / Рикошет** | The boss attack bounces from room to room along linked systems (visible arcs) | MUST |
| **Куәгер + Алиби** | After a breach, a witness statement review: find the liar (one scene) | SHOULD |
| **Наследник / Мұрагер** | Admin rights are inherited: a weak account passes access to the next system | SHOULD |
| **Жертва, Инкубатор, Желбағар** | Only if time remains and only as real mechanics | COULD |

Build the 4 MUST words first. The report and trailer name them explicitly.

## 8. Technical approach

- **Shell:** Electron, Vite, TypeScript. Three.js voxel renderer. Reuse the ThreatScope scene
  modules where useful (renderer/bloom pipeline, palette, labels, shaders, arcs, HUD styles).
  Drop FastAPI and SQLite entirely.
- **Game core:** a pure TypeScript state machine with unit tests: dice, rooms, weak spots, skills,
  curses, combos, auction, boss fight, XP/levels. Works with fake and real AI.
- **AI layer:** `ai/` module in the Electron main process (the key never reaches the page).
  One function per role, schema validation, timeout, fallback.
- **i18n:** a tiny `t(key)` helper with 3 JSON files.
- **Browser too:** the same renderer also runs in a normal browser (`npm run dev:web`), which lets
  us test fast on Mac without the Windows VM. AI calls go through a small dev proxy that holds the key
  on the server side; a static web build has no proxy and plays offline from the cache. The Windows
  `.exe` remains the submission.
- **Build:** electron-builder `portable` target for Windows. Build with GitHub Actions
  (`windows-latest`) or on Dimash's Windows VM. Test on a clean Win10 VM by hour ~20 and again at the end.
  An unsigned exe triggers SmartScreen: documented in the README.
- **Repo:** a NEW public GitHub repo (not the diploma repo). Reused ThreatScope code is listed in
  `docs/ASSETS.md` as pre-made work. Estimate under 30%, under the 50% limit.

## 9. Split of work

| | Pazun (design, front-end) | Dimash (cyber, logic, AI) |
|---|---|---|
| Visual | voxel renderer, hero builder, dungeon rooms, dice animation, ThreatScope Lens, arcs | — |
| UI | HUD, skill tree screen, auction screen, i18n screens, onboarding in 3 pictures | — |
| Logic | — | game state machine and tests, skills, curses, combos, boss |
| AI | Oracle look and voice lines | prompts, schemas, judge, cache generator |
| Content | marketing text, pitch, trailer, itch page | weak-spot catalog, lessons, real-world tips, cipher puzzles |
| Ship | trailer/deck, screenshots, report visuals | Windows VM build, GitHub, README, forms |

## 10. Demo and pitch plan

- **Quick Mission mode** (button on the title screen): pre-made hero, one company, 3 rooms, one
  boss, level 2 reached with the ThreatScope Lens unlocked. Total **under 60 seconds** of play.
- **40-second professional hands-on:** the pro clicks Quick Mission, rolls twice, finds one weak spot,
  chooses Report or Sell, sees the boss ricochet arcs, sees the level up and a curse. Nothing to read.
- **3-minute pitch script:** 0:00 problem and tagline (20s) · 0:20 live Quick Mission (90s) · 1:50 AI roles
  and curses (30s) · 2:20 ThreatScope Lens and what it teaches (20s) · 2:40 secret words and thanks (20s).
- Trailer (60–90s) records the same flow with captions in 3 languages.

## 11. Timeline (hours from start, ~14:00 Thu)

| Hours | Goal |
|---|---|
| 0–3 | New repo, Electron + Vite + Three.js shell, voxel cube kit, 3 JSON language files, AI hello-call |
| 3–12 | Core loop with fake AI: hero, one dungeon, dice, find, report, XP |
| 12–20 | Skill tree, curses, boss fight with ricochet, auction. First Windows .exe tested on the VM |
| 20–30 | Real AI: contract generator, Oracle, boss. Offline cache in 3 languages. Quick Mission mode |
| 30–40 | ThreatScope Lens, cipher, polish, sound, onboarding, balance, SHOULD words if time |
| 40–44 | Feature freeze. Final build, itch.io, README, ASSETS.md, report with screenshots |
| 44–48 | Submit step 1 (~14:00 Sat). Trailer or deck + Form 2 before 23:59. Rehearse the pitch |

Sleep in turns, always one person at the desk.

## 12. Submission checklist
- [ ] Portable Windows .exe tested on a clean Win10 VM
- [ ] itch.io page, open download, 3-language description
- [ ] Public GitHub: source, build, README, ASSETS.md (ThreatScope code, AI tools, licenses)
- [ ] Google Form 1, report (.pdf/.docx) with 5–15 screenshots
- [ ] Presentation or trailer + Google Form 2 before 23:59 Sat
- [ ] Pitch script, backup 1–2 minute video

## 13. Risks and my calls

Risks: scope (two people, five systems), Kazakh text quality, AI latency/offline (cache), curses feeling
unfair (tune on dice), teaching feeling like a lecture (one-line lessons, skip button), the meme persona
(keep it clean), unsigned exe, 50% rule (document reused code).

Calls I made, correct any:
- **Magic = AI everywhere:** spells are prompts, mana is Tokens, the spellbook is the skill tree, curses are AI
  failures, human habits are Guard Runes. ThreatScope Lens is an AI eye in the story.
- ThreatScope is not AI-powered today, so the real-world card stays honest (AI = roadmap).
- Dropped the Monopoly board. The game is a dungeon adventure with dice and a skill tree.
- Player is a good hacker on authorized contracts. "Grey hat" is the sell-or-report choice.
- The AI Game Master is the **Oracle** (campy mentor), the player's goal rank is **Dungeon Master**.
- 3 classes, 3 stats, 1 full dungeon (4 rooms) plus a 2nd only if time allows.
- ~12 skills, 5 curses, 3 combos in the first version.
- All art is built from cubes in code. No external art files.
- ThreatScope appears as an in-game item and an honest end screen.
- MUST words: Алгоритм, Аукцион, Дешифровка, Рикошет.

Open questions:
1. Which AI provider and key do you use at runtime, and is there a budget?
2. Do you want an AI voice for the Oracle (stretch), or text only?
3. Do you want the ThreatScope link/QR on the end screen to point to the GitHub repo or to a site?
