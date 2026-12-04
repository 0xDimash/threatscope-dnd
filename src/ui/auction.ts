import { t } from '../i18n';
import { button, el, layer } from './dom';

export interface AuctionOptions {
  lessonKey: string;
  gold: number;
  /** A weak account: selling it hands the access on to the next room (Heir). */
  heir?: boolean;
  onReport(): void;
  onSell(): void;
}

/** A weak spot was found: report it (XP, Trust) or sell it at the Auction (gold, Greed). */
export function show(root: HTMLElement, o: AuctionOptions): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  const real = el('p', '');
  real.append(el('span', 'tag', `${t('realworld.tag')}: ${t(`${o.lessonKey}.real`)}`));
  panel.append(
    el('h2', '', t('spot.title')),
    el('h3', '', t(`${o.lessonKey}.title`)),
    el('p', '', t(o.lessonKey)),
    real,
    el('h3', '', t('auction.title')),
    el('p', 'muted', `${t('auction.offer', { gold: o.gold })}. ${t('auction.warn')}`),
  );
  if (o.heir) panel.appendChild(el('p', 'tag', t('auction.heir')));
  const row = el('div', 'row');
  row.append(
    button(t('auction.report'), o.onReport, 'primary grow', 'R'),
    button(t('auction.sell'), o.onSell, 'gold grow', 'S'),
  );
  panel.appendChild(row);
  node.appendChild(panel);
  return { hide };
}
