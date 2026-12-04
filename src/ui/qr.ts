import qrcode from 'qrcode-generator';
import { el } from './dom';

/** A black-on-white QR code for a link, drawn on a canvas. */
export function qrCanvas(url: string, cls = ''): HTMLCanvasElement {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const cell = 5;
  const quiet = 2;
  const canvas = el('canvas', cls);
  canvas.width = canvas.height = (n + quiet * 2) * cell;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#000000';
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) g.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
  }
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `QR code: ${url}`);
  return canvas;
}
