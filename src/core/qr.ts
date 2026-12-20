/**
 * QR-kód helyben (terv D4, 5., KH3): `qrcode-generator`, M szintű hibajavítás,
 * SVG-kimenet 4 modulos csendes zónával. Az SVG-t DOM-mal építjük (nincs
 * innerHTML, nincs `style` attribútum – CSP, terv 7.).
 */
import qrcode from 'qrcode-generator';

export const QR_HIBAJAVITAS = 'M';
export const CSENDES_ZONA = 4;

/** A QR-mátrix: `true` = sötét modul. */
export function qrMatrix(szoveg: string): boolean[][] {
  const q = qrcode(0, QR_HIBAJAVITAS);
  q.addData(szoveg, 'Byte');
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/** Egyetlen `path` a sötét modulokra; a fehér háttér a csendes zónát is lefedi. */
export function qrSvg(doc: Document, szoveg: string): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const m = qrMatrix(szoveg);
  const n = m.length;
  const teljes = n + 2 * CSENDES_ZONA;
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${-CSENDES_ZONA} ${-CSENDES_ZONA} ${teljes} ${teljes}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'qr');
  svg.setAttribute('data-modulok', String(n));
  svg.setAttribute('role', 'img');
  const hatter = doc.createElementNS(NS, 'rect');
  hatter.setAttribute('x', String(-CSENDES_ZONA));
  hatter.setAttribute('y', String(-CSENDES_ZONA));
  hatter.setAttribute('width', String(teljes));
  hatter.setAttribute('height', String(teljes));
  hatter.setAttribute('fill', '#ffffff');
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r]![c]) d += `M${c} ${r}h1v1h-1z`;
  const ut = doc.createElementNS(NS, 'path');
  ut.setAttribute('d', d);
  ut.setAttribute('fill', '#000000');
  svg.append(hatter, ut);
  return svg;
}
