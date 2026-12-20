import { defineConfig, type Plugin } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mdHtml } from './scripts/md-html.ts';

const GYOKER = import.meta.dirname;
const BASE = '/qr-feladvanyok/';

// Többoldalas build (terv D1): minden rögzített cím saját index.html-t kap. A
// feladványoldalak vékony héjak; amelyiknek még nincs index.html-je (pl. a külön
// ágon készülő számzár), az kimarad, és a fájl megjelenésével magától bekerül.
const OLDALAK = [
  'robot',
  'aramkor',
  'vezetek',
  'labirintus',
  'kabel',
  'fenysugar',
  'szamzar',
  'szokitalalo',
  'meglepetes',
  'nyomtatas',
  'licencek',
];

function belepesiPontok(): Record<string, string> {
  const be: Record<string, string> = {
    fooldal: resolve(GYOKER, 'index.html'),
    nemtalalt: resolve(GYOKER, '404.html'),
  };
  for (const o of OLDALAK) {
    const f = resolve(GYOKER, o, 'index.html');
    if (existsSync(f)) be[o] = f;
  }
  return be;
}

/** Build-azonosító (D13, B4): a CI-ben a GITHUB_SHA, helyben a HEAD, végső esetben „dev”. */
function buildAzonosito(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: GYOKER, encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

function buildMeta(): Plugin {
  const id = buildAzonosito();
  return {
    name: 'qrf-build-meta',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'qrf-build', content: id }, injectTo: 'head' }],
  };
}

/** KH14: CSP minden oldalon, csak a buildben (a fejlesztői szerver <style>-injektálása így nem törik). */
export const CSP =
  "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";

function cspMeta(): Plugin {
  return {
    name: 'qrf-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  };
}

/** A licencoldal tartalma a HARMADIK-FELEK.md-ből (terv 5., egy forrás). */
function licencek(): Plugin {
  const md = resolve(GYOKER, 'HARMADIK-FELEK.md');
  return {
    name: 'qrf-licencek',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.endsWith(join('licencek', 'index.html'))) return html;
        return html.replace('<!--HARMADIK-FELEK-->', () => mdHtml(readFileSync(md, 'utf8')));
      },
    },
    configureServer(s) {
      s.watcher.add(md);
    },
  };
}

/**
 * A preview a GitHub Pages-hez hasonlóan szolgál ki (az e2e ezen fut): a fájlnevek
 * kis- és nagybetű-érzékenyek (a macOS fájlrendszere nem az), ismeretlen címre a
 * 404.html jön 404-es státusszal, perjel nélküli mappacímre 301.
 */
function pagesPreview(): Plugin {
  let dist = '';
  const pontosanVan = (reszek: string[]): boolean => {
    let hely = dist;
    for (const r of reszek) {
      try {
        if (!readdirSync(hely).includes(r)) return false;
      } catch {
        return false;
      }
      hely = join(hely, r);
    }
    return true;
  };
  return {
    name: 'qrf-pages-preview',
    configResolved(c) {
      dist = resolve(c.root, c.build.outDir);
    },
    configurePreviewServer(s) {
      s.middlewares.use((req, res, next) => {
        const ut = (req.url ?? '/').split(/[?#]/)[0] ?? '/';
        if (!ut.startsWith(BASE)) return next();
        let reszek: string[];
        try {
          reszek = decodeURIComponent(ut.slice(BASE.length)).split('/').filter(Boolean);
        } catch {
          reszek = ['\0'];
        }
        const ervenyes = !reszek.some((r) => r === '.' || r === '..' || r.includes('\0') || r.includes('\\'));
        if (ervenyes && pontosanVan(reszek)) {
          const hely = join(dist, ...reszek);
          if (statSync(hely).isDirectory()) {
            if (!ut.endsWith('/')) {
              res.statusCode = 301;
              res.setHeader('Location', `${ut}/`);
              return res.end();
            }
            if (!pontosanVan([...reszek, 'index.html'])) return nemTalalt(res);
          }
          return next();
        }
        return nemTalalt(res);
      });
      function nemTalalt(res: import('node:http').ServerResponse) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(readFileSync(join(dist, '404.html')));
      }
    },
  };
}

export default defineConfig({
  base: BASE,
  appType: 'mpa',
  plugins: [buildMeta(), cspMeta(), licencek(), pagesPreview()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: { input: belepesiPontok() },
  },
});
