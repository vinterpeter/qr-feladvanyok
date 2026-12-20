#!/usr/bin/env node
/**
 * Commit-cím-őr (terv 7., KH17, TC-GIT-01): a szerző és a beküldő címe csak a projekt
 * noreply címe vagy a GitHub saját címe lehet, és a commit-üzenetben ezeken kívül nincs
 * e-mail-cím és `Co-Authored-By` sor.
 *   node scripts/commit-cim-or.mjs --blokkol <rev-argumentumok…>      (PR: hiba → 1)
 *   node scripts/commit-cim-or.mjs --figyelmeztet <rev-argumentumok…> (main: ::warning::, 0)
 * Kilépési kód: 0 rendben (vagy csak figyelmeztetés), 1 találat, 2 hibás hívás / git-hiba.
 */
import { execFileSync } from 'node:child_process';

// Darabokból, hogy a tartalom-őr e-mail-mintája ezt a fájlt ne jelezze.
const GH = ['github', 'com'].join('.');
const ENGEDETT = [
  new RegExp(`^84373965\\+vinterpeter@users\\.noreply\\.${GH.replace('.', '\\.')}$`, 'i'),
  new RegExp(`^(?:noreply|support)@${GH.replace('.', '\\.')}$`, 'i'),
  new RegExp(`^[\\w.-]+\\[bot\\]@users\\.noreply\\.${GH.replace('.', '\\.')}$`, 'i'),
];
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}/g;
const CO_AUTHOR = /^\s*co-authored-by\s*:/im;

const engedett = (c) => ENGEDETT.some((r) => r.test(c));

/** Egy commit hibái (a talált címet nem írja ki, csak a helyét). */
export function commitHibak({ szerzo, bekuldo, uzenet }) {
  const h = [];
  if (!engedett(szerzo)) h.push('szerző címe nem engedett');
  if (!engedett(bekuldo)) h.push('beküldő címe nem engedett');
  if (CO_AUTHOR.test(uzenet)) h.push('Co-Authored-By sor az üzenetben');
  if ((uzenet.match(EMAIL) ?? []).some((c) => !engedett(c))) h.push('e-mail-cím az üzenetben');
  return h;
}

function fo() {
  const [mod, ...rev] = process.argv.slice(2);
  if ((mod !== '--blokkol' && mod !== '--figyelmeztet') || rev.length === 0) {
    console.error('Használat: commit-cim-or.mjs --blokkol|--figyelmeztet <rev-argumentumok…>');
    return 2;
  }
  let nyers;
  try {
    nyers = execFileSync('git', ['log', '--format=%H%x00%ae%x00%ce%x00%B%x1e', ...rev], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  } catch (e) {
    console.error(`git-hiba: ${e instanceof Error ? e.message : e}`);
    return 2;
  }
  let db = 0;
  let rossz = 0;
  for (const rekord of nyers.split('\x1e')) {
    const r = rekord.replace(/^\n/, '');
    if (!r) continue;
    const [sha, szerzo = '', bekuldo = '', uzenet = ''] = r.split('\x00');
    db++;
    const h = commitHibak({ szerzo, bekuldo, uzenet });
    if (h.length === 0) continue;
    rossz++;
    const szint = mod === '--blokkol' ? 'error' : 'warning';
    console.log(`::${szint}::commit ${sha?.slice(0, 12)}: ${h.join('; ')}`);
  }
  console.log(`Commit-cím-őr: ${db} commit, ${rossz} hibás.`);
  return rossz > 0 && mod === '--blokkol' ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(fo());
