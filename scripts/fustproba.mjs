#!/usr/bin/env node
/**
 * Füstpróba a kirakott címen (terv 7., KH19, TC-CI-04, 05). Függőség nélküli, beépített `fetch`.
 *   ELVART_BUILD=<sha> node scripts/fustproba.mjs [alapcím]
 * Ellenőrzi: főoldal, nyomtatóoldal, licencoldal és a 9 feladványcím 200, a bennük hivatkozott
 * CSS/JS 200, a `qrf-build` meta = ELVART_BUILD; egy ismeretlen cím 404-gyel a 404.html-t adja,
 * és az abban hivatkozott szkript 200. A HTML-kérések gyorsítótár-kerülő `?v=` paramétert kapnak
 * (az oldal a queryt nem olvassa, D2). Hibánál újrapróbál, amíg a határidő le nem jár.
 * Környezet: FUST_HATARIDO_MS (alap 15 perc), FUST_KOZ_MS (alap 30 mp).
 * Kilépési kód: 0 zöld, 1 a határidőig nem lett zöld, 2 hibás hívás.
 */

const ALAP = (process.argv[2] ?? 'https://vinterpeter.github.io/qr-feladvanyok/').replace(/\/?$/, '/');
const ELVART = process.env.ELVART_BUILD ?? '';
const HATARIDO_MS = Number(process.env.FUST_HATARIDO_MS ?? 15 * 60_000);
const KOZ_MS = Number(process.env.FUST_KOZ_MS ?? 30_000);
const OLDALAK = ['', 'nyomtatas/', 'licencek/', 'robot/', 'aramkor/', 'vezetek/', 'labirintus/', 'kabel/', 'fenysugar/', 'szamzar/', 'szokitalalo/', 'meglepetes/'];

if (!ELVART || !Number.isFinite(HATARIDO_MS) || !Number.isFinite(KOZ_MS)) {
  console.error('Használat: ELVART_BUILD=<sha> node scripts/fustproba.mjs [alapcím]');
  process.exit(2);
}

const v = encodeURIComponent(ELVART);

/** A HTML-ben hivatkozott saját szkriptek és stíluslapok abszolút címe. */
function eroforrasok(html, oldalCim) {
  const ki = new Set();
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const src = tag.match(/\b(?:src|href)\s*=\s*"([^"]+)"/i)?.[1];
    if (!src) continue;
    if (/^<link/i.test(tag) && !/\brel\s*=\s*"(?:stylesheet|modulepreload)"/i.test(tag)) continue;
    ki.add(new URL(src, oldalCim).href);
  }
  return [...ki];
}

async function kerdez(cim) {
  const r = await fetch(cim, { redirect: 'follow', cache: 'no-store' });
  return { status: r.status, szoveg: await r.text() };
}

async function egyProba() {
  const hibak = [];
  const ellenorzott = new Set();
  const eroforras = async (cim) => {
    if (ellenorzott.has(cim)) return;
    ellenorzott.add(cim);
    const { status } = await kerdez(cim);
    if (status !== 200) hibak.push(`${status} ${cim}`);
  };
  for (const o of OLDALAK) {
    const cim = `${ALAP}${o}`;
    const { status, szoveg } = await kerdez(`${cim}?v=${v}`);
    if (status !== 200) {
      hibak.push(`${status} ${cim}`);
      continue;
    }
    const build = szoveg.match(/<meta\s+name="qrf-build"\s+content="([^"]*)"/i)?.[1];
    if (build !== ELVART) hibak.push(`qrf-build ${build ?? 'nincs'} ≠ ${ELVART}: ${cim}`);
    for (const e of eroforrasok(szoveg, cim)) await eroforras(e);
  }
  const nincs = `${ALAP}nincs-ilyen/`;
  const n = await kerdez(`${nincs}?v=${v}`);
  if (n.status !== 404) hibak.push(`${n.status} (404 helyett) ${nincs}`);
  const atiranyito = eroforrasok(n.szoveg, nincs).filter((c) => c.endsWith('.js'));
  if (atiranyito.length === 0) hibak.push(`a 404-es lapon nincs átirányító szkript: ${nincs}`);
  for (const e of atiranyito) await eroforras(e);
  return hibak;
}

const kezdet = Date.now();
for (let proba = 1; ; proba++) {
  let hibak;
  try {
    hibak = await egyProba();
  } catch (e) {
    hibak = [`hálózati hiba: ${e instanceof Error ? e.message : e}`];
  }
  if (hibak.length === 0) {
    console.log(`Füstpróba zöld (${proba}. próba): ${ALAP}, build ${ELVART}`);
    process.exit(0);
  }
  const hatra = HATARIDO_MS - (Date.now() - kezdet);
  console.log(`${proba}. próba: ${hibak.length} hiba\n  ${hibak.slice(0, 10).join('\n  ')}`);
  if (hatra < KOZ_MS) {
    console.error(`::error::Füstpróba piros: a határidőig (${Math.round(HATARIDO_MS / 1000)} mp) nem lett zöld.`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, KOZ_MS));
}
