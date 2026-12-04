import type { GameState } from '../core/game';
import { rankForLevel, XP_FOR_LEVEL } from '../core/progression';
import { t } from '../i18n';
import { button, el, ICON_COLORS, ICONS, iconStat, layer, pixelIcon } from './dom';
import { hotkeyOf } from './keys';

export interface HudHandlers {
  onRoll(): void;
  onNext(): void;
  onSkills(): void;
  onLens(): void;
  onSettings(): void;
}

export interface Hud {
  update(state: GameState): void;
  say(text: string): void;
  toast(text: string): void;
  showDice(roll: number, kind: '' | 'crit' | 'fail'): void;
  clearDice(): void;
  setBusy(busy: boolean): void;
  setWalkMode(on: boolean): void;
  hide(): void;
}

export function show(root: HTMLElement, h: HudHandlers): Hud {
  const { node, hide } = layer(root, 'hud');
  const top = el('div', 'hud-top');
  const bottom = el('div', 'hud-bottom');
  node.append(top, bottom);

  const stats = el('div', 'panel');
  const place = el('div', 'panel');
  top.append(stats, place);

  const oracle = el('div', 'panel oracle');
  oracle.style.visibility = 'hidden';
  const actions = el('div', 'row');
  bottom.append(oracle, actions);

  let busy = false;
  let walkMode = false;
  let last: GameState | null = null;
  const rollBtn = button(t('btn.roll'), h.onRoll, 'primary', 'R');
  const nextBtn = button(t('hud.nextRoom'), h.onNext, '', 'N');
  const skillsBtn = button(t('skills.title'), h.onSkills, '', 'K');
  const lensBtn = button(t('lens.title'), h.onLens, 'gold', 'L');
  lensBtn.style.display = 'none';
  const gear = button('', h.onSettings, 'icon', 'Escape');
  gear.title = t('settings.title');
  gear.setAttribute('aria-label', t('settings.title'));
  gear.appendChild(pixelIcon([...ICONS.gear], ICON_COLORS, 3));
  actions.append(gear, lensBtn, skillsBtn, nextBtn, rollBtn);

  /** Dungeon HUD hotkeys answer only while no other screen is open above it. */
  const onKey = (e: KeyboardEvent): void => {
    if (!node.isConnected) {
      window.removeEventListener('keydown', onKey);
      return;
    }
    if (e.repeat || root.querySelectorAll('.layer').length !== 1) return;
    const key = hotkeyOf(e.code);
    const btn = key ? node.querySelector<HTMLButtonElement>(`button[data-key="${key}"]:not(:disabled)`) : null;
    if (!btn) return;
    e.preventDefault();
    btn.click();
  };
  window.addEventListener('keydown', onKey);

  const apply = (): void => {
    const s = last;
    if (!s?.dungeon) return;
    const hero = s.hero;
    const lo = XP_FOR_LEVEL[hero.level] ?? 0;
    const hi = XP_FOR_LEVEL[hero.level + 1] ?? lo + 1;
    const pct = hero.level >= 8 ? 100 : Math.max(0, Math.min(100, ((hero.xp - lo) / (hi - lo)) * 100));
    stats.replaceChildren();
    const line1 = el('div', 'stat');
    line1.append(el('b', '', hero.name), iconStat('star', t('hud.levelTip', { rank: t(`rank.${rankForLevel(hero.level)}`) }), hero.level));
    const bar = el('div', 'xpbar');
    bar.title = t('hud.xp');
    const fill = el('i');
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);
    const line2 = el('div', 'stat icons');
    line2.append(
      iconStat('token', t('hud.tokens'), hero.tokens),
      iconStat('trust', t('hud.trust'), hero.trust),
      iconStat('gold', t('hud.gold'), hero.gold),
      iconStat('greed', t('hud.greed'), hero.greed),
    );
    stats.append(line1, bar, line2);

    const d = s.dungeon;
    const inRoom = d.spots.filter((x) => x.room === d.room);
    place.replaceChildren(
      (() => {
        const r = el('div', 'stat');
        r.append(iconStat('door', t('hud.room')), el('b', '', t(`room.${d.room}`)));
        return r;
      })(),
      (() => {
        const f = el('div', 'stat');
        f.append(iconStat('find', t('hud.foundTip'), `${inRoom.filter((x) => x.found).length}/${inRoom.length}`));
        return f;
      })(),
      (() => {
        const a = el('div', 'stat hud-alert');
        a.classList.toggle('hot', d.alert > 0);
        a.append(el('span', '', t('hud.alert')), el('b', '', String(d.alert)));
        return a;
      })(),
    );
    skillsBtn.classList.toggle('pulse', hero.skillPoints > 0);
    // the Lens is only available once the skill is learned (level 2)
    const hasLens = hero.skills.includes('threatscope_lens');
    lensBtn.style.display = hasLens ? '' : 'none';
    lensBtn.disabled = busy || !hasLens;
    rollBtn.disabled = busy;
    nextBtn.disabled = busy;
    const nextLabel = nextBtn.firstChild;
    if (nextLabel) nextLabel.textContent = d.room === 'network' ? t('hud.toBoss') : t('hud.nextRoom');
    // Walk mode drives search and room changes from the keyboard.
    rollBtn.style.display = walkMode ? 'none' : '';
    nextBtn.style.display = walkMode ? 'none' : '';
  };

  return {
    update(s) {
      last = s;
      apply();
    },
    say(text) {
      const eye = iconStat('eye', t('oracle.name'));
      oracle.replaceChildren(eye, el('span', '', text));
      oracle.style.visibility = 'visible';
    },
    toast(text) {
      const n = el('div', 'toast', text);
      node.appendChild(n);
      window.setTimeout(() => n.remove(), 2400);
    },
    showDice(roll, kind) {
      this.clearDice();
      node.appendChild(el('div', `dice-num ${kind}`.trim(), String(roll)));
    },
    clearDice() {
      node.querySelectorAll('.dice-num').forEach((n) => n.remove());
    },
    setBusy(b) {
      busy = b;
      apply();
    },
    setWalkMode(v) {
      walkMode = v;
      apply();
    },
    hide: () => {
      window.removeEventListener('keydown', onKey);
      hide();
    },
  };
}
