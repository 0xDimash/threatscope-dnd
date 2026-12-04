import { claimLink, isClaimed } from '../core/linkBonus';
import { t } from '../i18n';
import { el } from './dom';

export interface SiteLink {
  id: string;
  name: string;
  url: string;
  tag: string;
}

/** The places we point to. Opening each one for the first time pays a small bonus. */
export const SITE_LINKS: SiteLink[] = [
  { id: 'site', name: 'ThreatScope site', url: 'https://threatscope.carrd.co/', tag: 'the product page' },
  { id: 'core', name: 'ThreatScope', url: 'https://github.com/0xDimash/threatscope', tag: 'main project' },
  { id: 'game', name: 'ThreatScope DnD', url: 'https://github.com/0xDimash/threatscope-dnd', tag: 'this game' },
];

export const LINK_BONUS_EVENT = 'tsdnd:link-bonus';

/** A link that opens in a new tab and, the first time, tells the game to pay the bonus. */
export function bonusLink(link: SiteLink, text: string): HTMLAnchorElement {
  const a = el('a', 'aiterm-link', text);
  a.href = link.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  const badge = el('span', 'link-bonus', isClaimed(link.id) ? '✓' : t('link.bonus'));
  a.addEventListener('click', () => {
    if (claimLink(link.id)) {
      badge.textContent = '✓';
      window.dispatchEvent(new CustomEvent(LINK_BONUS_EVENT));
    }
  });
  a.append(' ', badge);
  return a;
}
