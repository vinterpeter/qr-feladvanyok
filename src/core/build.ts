/**
 * Build-azonosító és a végleges cím (terv D13, B4, 5.). Az azonosítót a build
 * minden oldal `<meta name="qrf-build">` elemébe írja (vite.config.ts); a főoldal
 * láblécében az első 7 karaktere látszik.
 */

/** A kártyák QR-kódjai mindig ezt a címet kódolják, nem a `location`-ből számoltat. */
export const SITE_URL = 'https://vinterpeter.github.io/qr-feladvanyok/';

export function buildAzonosito(doc: Pick<Document, 'querySelector'> = document): string {
  const m = doc.querySelector<HTMLMetaElement>('meta[name="qrf-build"]');
  return m?.content || 'dev';
}

/** Commit-SHA esetén az első 7 karakter, egyébként változatlan (pl. „dev”). */
export const rovidBuild = (id: string): string => (/^[0-9a-f]{40}$/.test(id) ? id.slice(0, 7) : id);
