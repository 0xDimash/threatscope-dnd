import type { GameState } from '../core/game';
import { rankForLevel, XP_FOR_LEVEL } from '../core/progression';
import { t } from '../i18n';
import { button, el, layer } from './dom';

export interface HudHandlers {
  onRoll(): void;
  onNext(): void;
  onSkills(): void;
  onLens(): void;
}

export interface Hud {
  update(state: GameState): void;
  say(text: string): void;
  toast(text: string): void;
  showDice(roll: number, kind: '' | 'crit' | 'fail'): void;
  clearDice(): void;
  setBusy(busy: boolean): void;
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
  let last: GameState | null = null;
  const rollBtn = button(t('btn.roll'), h.onRoll, 'primary');
  const nextBtn = button(t('hud.nextRoom'), h.onNext);
  const skillsBtn = button(t('skills.title'), h.onSkills);
  const lensBtn = button(t('lens.title'), h.onLens, 'gold');
  lensBtn.style.display = 'none';
  actions.append(lensBtn, skillsBtn, nextBtn, rollBtn);

  const apply = (): void => {
    const s = last;
    if (!s?.dungeon) return;
    const hero = s.hero;
    const lo = XP_FOR_LEVEL[hero.level] ?? 0;
    const hi = XP_FOR_LEVEL[hero.level + 1] ?? lo + 1;
    const pct = hero.level >= 8 ? 100 : Math.max(0, Math.min(100, ((hero.xp - lo) / (hi - lo)) * 100));
    stats.replaceChildren();
    const line1 = el('div', 'stat');
    line1.append(el('b', '', hero.name), el('span', '', `${t(`rank.${rankForLevel(hero.level)}`)} · ${t('hud.level', { level: hero.level })}`));
    const bar = el('div', 'xpbar');
    const fill = el('i');
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);
    const line2 = el('div', 'stat');
    line2.append(
      el('span', '', `${t('hud.tokens')}: `), el('b', '', String(hero.tokens)),
      el('span', '', ` ${t('hud.trust')}: `), el('b', '', String(hero.trust)),
      el('span', '', ` ${t('hud.gold')}: `), el('b', '', String(hero.gold)),
      el('span', '', ` ${t('hud.greed')}: `), el('b', '', String(hero.greed)),
    );
    stats.append(line1, bar, line2);

    const d = s.dungeon;
    const inRoom = d.spots.filter((x) => x.room === d.room);
    place.replaceChildren(
      el('div', 'stat', `${t('hud.room')}: ${t(`room.${d.room}`)}`),
      el('div', 'stat', t('hud.found', { found: inRoom.filter((x) => x.found).length, total: inRoom.length })),
    );
    skillsBtn.classList.toggle('pulse', hero.skillPoints > 0);
    // the Lens is only available once the skill is learned (level 2)
    lensBtn.style.display = hero.skills.includes('threatscope_lens') ? '' : 'none';
    lensBtn.disabled = busy;
    rollBtn.disabled = busy;
    nextBtn.disabled = busy;
    nextBtn.textContent = d.room === 'network' ? t('hud.toBoss') : t('hud.nextRoom');
  };

  return {
    update(s) {
      last = s;
      apply();
    },
    say(text) {
      oracle.replaceChildren(el('b', '', `${t('oracle.name')}: `), el('span', '', text));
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
    hide,
  };
}
