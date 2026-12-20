/**
 * Szűk Markdown → HTML átalakító a licencoldalhoz (terv 5.: a `/licencek/` oldal
 * buildkor a `HARMADIK-FELEK.md`-ből készül, egy forrásból). Csak ezt ismeri:
 * `#`–`###` cím, `- ` lista, bekezdés, `**félkövér**`, `` `kód` ``, és
 * `[szöveg](https://…)` hivatkozás. Minden szöveg escape-elve; más sémájú
 * hivatkozás (javascript:, data:, relatív) szövegként marad.
 */

const ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPE[c] ?? c);

function sorbeli(s: string): string {
  let h = escapeHtml(s);
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  h = h.replace(
    /\[([^\]]+)\]\((https:\/\/[^\s()<>"']+)\)/g,
    (_m, szoveg: string, url: string) => `<a href="${url}" rel="noopener noreferrer">${szoveg}</a>`,
  );
  return h;
}

export function mdHtml(md: string): string {
  const ki: string[] = [];
  let bekezdes: string[] = [];
  let lista: string[] | null = null;
  const lezar = () => {
    if (bekezdes.length) ki.push(`<p>${sorbeli(bekezdes.join(' '))}</p>`);
    bekezdes = [];
    if (lista) ki.push(`<ul>${lista.map((l) => `<li>${sorbeli(l)}</li>`).join('')}</ul>`);
    lista = null;
  };
  for (const nyers of md.replace(/\r\n?/g, '\n').split('\n')) {
    const sor = nyers.trimEnd();
    const cim = /^(#{1,3})\s+(.*)$/.exec(sor);
    const elem = /^[-*]\s+(.*)$/.exec(sor);
    if (cim) {
      lezar();
      const n = (cim[1] ?? '#').length + 1; // az oldal h1-e külön van
      ki.push(`<h${n}>${sorbeli(cim[2] ?? '')}</h${n}>`);
    } else if (elem) {
      if (bekezdes.length) {
        ki.push(`<p>${sorbeli(bekezdes.join(' '))}</p>`);
        bekezdes = [];
      }
      (lista ??= []).push(elem[1] ?? '');
    } else if (sor.trim() === '') {
      lezar();
    } else if (lista && /^\s+\S/.test(nyers)) {
      lista[lista.length - 1] += ` ${sor.trim()}`;
    } else {
      if (lista) lezar();
      bekezdes.push(sor.trim());
    }
  }
  lezar();
  return ki.join('\n');
}
