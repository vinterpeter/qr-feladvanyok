/**
 * A közös keret e2e-tesztjei a csak tesztben használt próba-feladványon (U1a).
 * A tesztelő eseteinek (TC-KOZOS, TC-UTAS, TC-ELR) keretre vonatkozó része;
 * a típusonkénti változatok az U2–U5 egységekben futnak a valódi feladványokon.
 */
import { mondatokSzama, szavakSzama } from '../../src/core/keret';
import { ALLO, FEKVO, allapot, betolt, expect, kiadas, koppint, megold, test } from './segedek';

const UJ = '.gomb-uj';

test.describe('TC-KOZOS – közös állapotátmenetek', () => {
  test('TC-KOZOS-01: megoldás után jutalom és zárolás; az „Új pálya” működik', async ({ page }) => {
    await betolt(page);
    await expect(page.locator('.jutalom')).toBeHidden();
    await megold(page);
    await expect(page.locator('.jutalom')).toBeVisible();
    await expect(page.locator('.jutalom')).toContainText('Ügyes vagy!');
    const megoldott = await allapot(page);
    for (let i = 0; i < 9; i++) await koppint(page, i, true);
    expect(await allapot(page)).toBe(megoldott);
    await page.locator('.gomb-ujra').tap();
    expect(await allapot(page)).toBe(megoldott);
    await expect(page.locator('main')).toHaveAttribute('data-jutalom-db', '1');
    await page.locator(UJ).tap();
    await expect(page.locator('.jutalom')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('data-zarolt', '1');
    const elotte = await allapot(page);
    await koppint(page, 4);
    expect(await allapot(page)).not.toBe(elotte);
  });

  test('TC-KOZOS-02: az „Új pálya” a betöltéstől látható, szerkezetében különböző pályát ad', async ({ page }) => {
    await betolt(page);
    await expect(page.locator(UJ)).toBeVisible();
    const a = await kiadas(page);
    await page.locator(UJ).tap();
    await expect.poll(async () => (await kiadas(page)).generalasok).toBe(2);
    const b = await kiadas(page);
    expect(b.palya).not.toEqual(a.palya);
    expect(b.ujjlenyomat).not.toBe(a.ujjlenyomat);
  });

  test('TC-KOZOS-03: „Új pálya” futó animációt megszakít, az új pálya fogad bevitelt', async ({ page }) => {
    await betolt(page);
    // 1) elem-animáció közben
    await koppint(page, 0);
    await expect(page.locator('.villan')).toHaveCount(1);
    await page.locator(UJ).tap();
    await expect(page.locator('.villan')).toHaveCount(0);
    await expect(page.locator('main')).toHaveAttribute('data-megszakitva', '1');
    await page.waitForTimeout(1000);
    await expect(page.locator('.villan')).toHaveCount(0);
    // 2) jutalom-animáció közben
    await megold(page);
    await expect(page.locator('.jutalom')).toBeVisible();
    await page.waitForTimeout(350); // a B15-ös 300 ms-os védelem után
    await page.locator(UJ).tap();
    await expect(page.locator('.jutalom')).toBeHidden();
    await page.waitForTimeout(1000);
    await expect(page.locator('.jutalom')).toBeHidden();
    const elotte = await allapot(page);
    await koppint(page, 4);
    expect(await allapot(page)).not.toBe(elotte);
  });

  test('TC-KOZOS-04: minden gombon felirat és ikon; az „Újra” ikonja eltér', async ({ page }) => {
    await betolt(page);
    const gombok = page.locator('.keret button.gomb');
    await expect(gombok).not.toHaveCount(0);
    for (const g of await gombok.all()) {
      if (!(await g.isVisible())) continue;
      expect((await g.locator('.gomb-felirat').innerText()).trim().length).toBeGreaterThan(0);
      await expect(g.locator('svg.ikon')).toHaveCount(1);
    }
    const ujIkon = await page.locator(`${UJ} svg.ikon`).getAttribute('data-ikon');
    const ujraIkon = await page.locator('.gomb-ujra svg.ikon').getAttribute('data-ikon');
    expect(ujIkon).toBeTruthy();
    expect(ujraIkon).toBeTruthy();
    expect(ujraIkon).not.toBe(ujIkon);
    // „Újra” csak a kérő feladványnál (B21)
    await betolt(page, { ut: 'ujra-nelkul.html' });
    await expect(page.locator('.gomb-ujra')).toHaveCount(0);
  });

  test('TC-KOZOS-05: elforgatás megtartja a részleges állapotot, nem generál újra', async ({ page }) => {
    await betolt(page);
    await koppint(page, 0);
    await koppint(page, 8);
    const elotte = { a: await allapot(page), k: await kiadas(page) };
    await page.setViewportSize(FEKVO);
    await page.setViewportSize(ALLO);
    expect(await allapot(page)).toBe(elotte.a);
    const utana = await kiadas(page);
    expect(utana.ujjlenyomat).toBe(elotte.k.ujjlenyomat);
    expect(utana.generalasok).toBe(1);
    expect(utana.elozmeny).toEqual(elotte.k.elozmeny);
  });

  test('TC-KOZOS-06: elforgatás megoldott állapotban: zárolt marad, a jutalom nem indul újra', async ({ page }) => {
    await betolt(page);
    await megold(page);
    await expect(page.locator('.jutalom')).toBeVisible();
    const megoldott = await allapot(page);
    await page.waitForTimeout(1100); // a jutalom-animáció lefut
    const lefutott = async () => {
      const allapotok = await page.evaluate(() =>
        document.querySelector('.jutalom-tabla')!.getAnimations().map((a) => a.playState),
      );
      expect(allapotok.length).toBeGreaterThan(0);
      expect(allapotok.every((s) => s === 'finished')).toBe(true);
    };
    await lefutott();
    await page.setViewportSize(FEKVO);
    await page.waitForTimeout(100);
    await lefutott();
    await page.setViewportSize(ALLO);
    await page.waitForTimeout(100);
    await lefutott();
    await expect(page.locator('.jutalom')).toBeVisible();
    await expect(page.locator('main')).toHaveAttribute('data-jutalom-db', '1');
    await koppint(page, 3, true);
    expect(await allapot(page)).toBe(megoldott);
  });

  test('TC-KOZOS-07: nincs hivatkozás a feladványoldalon', async ({ page }) => {
    await betolt(page);
    expect(await page.locator('a[href], area[href], form[action]').count()).toBe(0);
  });

  for (const csokkentett of [true, false]) {
    test(`TC-KOZOS-08: mozgáscsökkentés ${csokkentett ? 'BE: nincs elmozdulás/méretezés, áttűnés ≤ 200 ms' : 'KI (ellenpróba): a jutalom mozog'}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: csokkentett ? 'reduce' : 'no-preference' });
      await betolt(page);
      await expect(page.locator('main')).toHaveAttribute('data-mozgas', csokkentett ? 'csokkentett' : 'teljes');
      // Lámpa-villanás: a mintavétel a villanó elemen.
      await koppint(page, 0);
      const villan = await page.evaluate(async () => {
        const e = document.querySelector('.villan') as HTMLElement | null;
        if (!e) return null;
        const ki: string[] = [];
        let d = 0;
        for (let i = 0; i < 8; i++) {
          const s = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          ki.push(`${s.transform}|${Math.round(r.width)}x${Math.round(r.height)}`);
          d = Math.max(d, parseFloat(s.animationDuration) || 0);
          await new Promise((f) => setTimeout(f, 20));
        }
        return { ki, d };
      });
      expect(villan).not.toBeNull();
      if (csokkentett) {
        expect(villan!.d).toBeLessThanOrEqual(0.2);
        expect(new Set(villan!.ki).size).toBe(1);
        expect(villan!.ki[0]!.startsWith('none|')).toBe(true);
      }
      await koppint(page, 0); // vissza a kezdőállásra, hogy a kiadott megoldás érvényes legyen
      await page.waitForTimeout(700);
      await megold(page);
      await expect(page.locator('.jutalom')).toBeVisible();
      const minta = await page.evaluate(async () => {
        const tabla = document.querySelector('.jutalom-tabla') as HTMLElement;
        const ki: string[] = [];
        const idok: number[] = [];
        for (let i = 0; i < 12; i++) {
          const s = getComputedStyle(tabla);
          const r = tabla.getBoundingClientRect();
          ki.push(`${s.transform}|${Math.round(r.width)}x${Math.round(r.height)}`);
          idok.push(parseFloat(s.animationDuration) || 0);
          await new Promise((f) => setTimeout(f, 50));
        }
        return { ki, idok };
      });
      if (csokkentett) {
        expect(new Set(minta.ki).size).toBe(1);
        expect(minta.ki[0]!.startsWith('none|')).toBe(true);
        for (const d of minta.idok) expect(d).toBeLessThanOrEqual(0.2);
      } else {
        expect(new Set(minta.ki).size).toBeGreaterThan(1);
      }
    });
  }

  test('TC-KOZOS-09: 300 ms-on belüli dupla koppintás egy új pályát ad, 400 ms-os kettőt', async ({ page }) => {
    await betolt(page);
    expect((await kiadas(page)).elozmeny).toHaveLength(1);
    await page.locator(UJ).tap();
    await page.waitForTimeout(150);
    await page.locator(UJ).tap();
    await page.waitForTimeout(100);
    expect((await kiadas(page)).generalasok).toBe(2);
    expect((await kiadas(page)).elozmeny).toHaveLength(2);
    await page.waitForTimeout(400);
    await page.locator(UJ).tap();
    await page.waitForTimeout(400);
    await page.locator(UJ).tap();
    await page.waitForTimeout(100);
    expect((await kiadas(page)).generalasok).toBe(4);
    expect((await kiadas(page)).elozmeny).toHaveLength(4);
  });

  test('elavult pálya késői „megoldva” hívása nem zárolja és nem jutalmazza az új pályát (A5)', async ({ page }) => {
    await betolt(page);
    await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__REGI_API__ = w.__PROBA_API__;
    });
    await page.locator(UJ).tap();
    const zarolva = await page.evaluate(() => {
      const regi = (window as unknown as { __REGI_API__: { megoldva(): void; zarolva(): boolean } }).__REGI_API__;
      regi.megoldva();
      return regi.zarolva();
    });
    expect(zarolva).toBe(true);
    // A régi API-n bejelentett késői animáció azonnal megszakad, és később nem fut újra (C4).
    const kesoi = await page.evaluate(() => {
      const regi = (window as unknown as { __REGI_API__: { animacio(a: { megszakit(): void }): void } }).__REGI_API__;
      const w = window as unknown as { __KESOI__: number };
      w.__KESOI__ = 0;
      regi.animacio({ megszakit: () => { w.__KESOI__++; } });
      return w.__KESOI__;
    });
    expect(kesoi).toBe(1);
    await page.waitForTimeout(350);
    await page.locator(UJ).tap();
    expect(await page.evaluate(() => (window as unknown as { __KESOI__: number }).__KESOI__)).toBe(1);
    await expect(page.locator('.jutalom')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('data-zarolt', '1');
    const elotte = await allapot(page);
    await koppint(page, 4);
    expect(await allapot(page)).not.toBe(elotte);
  });

  test('lefutott animáció megszakítója a következő „Új pálya”-nál már nem fut (C1)', async ({ page }) => {
    await betolt(page);
    await koppint(page, 0);
    await page.waitForTimeout(800); // a villanás (600 ms) lefut, és késznek jelenti magát
    await page.locator(UJ).tap();
    await expect(page.locator('main')).not.toHaveAttribute('data-megszakitva', /.+/);
  });

  test('TC-KOZOS-10: elforgatás futó animáció közben nem generál újra', async ({ page }) => {
    await betolt(page);
    await koppint(page, 2);
    const a = await allapot(page);
    await page.setViewportSize(FEKVO);
    await page.waitForTimeout(700);
    expect(await allapot(page)).toBe(a);
    expect((await kiadas(page)).generalasok).toBe(1);
  });

  test('„Újra” a kezdőállásra állít vissza, új pálya nélkül', async ({ page }) => {
    await betolt(page);
    const kezdo = await allapot(page);
    await koppint(page, 1);
    expect(await allapot(page)).not.toBe(kezdo);
    await page.locator('.gomb-ujra').tap();
    expect(await allapot(page)).toBe(kezdo);
    expect((await kiadas(page)).generalasok).toBe(1);
  });
});

test.describe('TC-UTAS – utasítás és felolvasás', () => {
  test('TC-UTAS-01: ≤ 2 mondat, ≤ 12 szó, ≥ 24 px, nem csupa nagybetű', async ({ page }) => {
    await betolt(page);
    const u = page.locator('.utasitas');
    const szoveg = (await u.innerText()).trim();
    expect(szoveg).toBe('Kapcsold fel az összes lámpát!');
    expect(szavakSzama(szoveg)).toBeLessThanOrEqual(12);
    expect(mondatokSzama(szoveg)).toBeLessThanOrEqual(2);
    expect(szoveg).not.toBe(szoveg.toUpperCase());
    for (const meret of [ALLO, FEKVO]) {
      await page.setViewportSize(meret);
      const px = await u.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(px).toBeGreaterThanOrEqual(24);
      expect(await u.evaluate((e) => getComputedStyle(e).textTransform)).toBe('none');
    }
  });

  test('TC-UTAS-02: a hangszóró-gomb magyar hanggal felolvassa a látható utasítást', async ({ page }) => {
    await betolt(page, { hang: 'hu' });
    await expect(page.locator('.gomb-hang')).toBeVisible();
    await page.locator('.gomb-hang').tap();
    const naplo = await page.evaluate(() => (window as unknown as { __HANG_NAPLO__: unknown[] }).__HANG_NAPLO__);
    expect(naplo).toContainEqual({ esemeny: 'speak', szoveg: 'Kapcsold fel az összes lámpát!', lang: 'hu-HU' });
  });

  test('TC-UTAS-03: késleltetett hangbetöltés után megjelenik és működik', async ({ page }) => {
    await betolt(page, { hang: 'kesleltetett' });
    await expect(page.locator('.gomb-hang')).toBeHidden();
    await expect(page.locator('.gomb-hang')).toBeVisible({ timeout: 4000 });
    await page.locator('.gomb-hang').tap();
    const naplo = await page.evaluate(() => (window as unknown as { __HANG_NAPLO__: Array<{ esemeny: string }> }).__HANG_NAPLO__);
    expect(naplo.some((n) => n.esemeny === 'speak')).toBe(true);
  });

  for (const hang of ['en', 'nincs'] as const) {
    test(`TC-UTAS-0${hang === 'en' ? 4 : 5}: ${hang === 'en' ? 'csak angol hang' : 'nincs beszédszintézis'} → nincs gomb, játszható`, async ({ page }) => {
      await betolt(page, { hang });
      await page.waitForTimeout(3200);
      await expect(page.locator('.gomb-hang')).toBeHidden();
      await megold(page);
      await expect(page.locator('.jutalom')).toBeVisible();
    });
  }

  test('TC-UTAS-07: ismételt koppintás leállítja a futó felolvasást és elölről kezdi', async ({ page }) => {
    await betolt(page, { hang: 'hu' });
    await page.locator('.gomb-hang').tap();
    await page.waitForTimeout(500);
    await page.locator('.gomb-hang').tap();
    const naplo = await page.evaluate(() => (window as unknown as { __HANG_NAPLO__: Array<{ esemeny: string }> }).__HANG_NAPLO__);
    expect(naplo.map((n) => n.esemeny)).toEqual(['cancel', 'speak', 'cancel', 'speak']);
  });
});

test.describe('TC-ELR – elrendezés, érintés', () => {
  const nezetek = [
    ['álló', ALLO],
    ['fekvő', FEKVO],
    ['fekvő, alacsony', { width: 1133, height: 560 }],
  ] as const;

  for (const [nev, meret] of nezetek) {
    test(`TC-ELR-01/03/07: ${nev} nézet: görgetés nélkül, gombok ≥ 48×48, nem fednek át, margó ≥ 24 px`, async ({ page }) => {
      await page.setViewportSize(meret);
      await betolt(page);
      const m = await page.evaluate(() => {
        const d = document.documentElement;
        const kezelok = [...document.querySelectorAll('.keret button')]
          .filter((e) => !(e as HTMLElement).hidden && getComputedStyle(e).display !== 'none')
          .map((e) => {
            const r = e.getBoundingClientRect();
            return { nev: e.className, x: r.left, y: r.top, w: r.width, h: r.height };
          });
        const j = document.querySelector('[data-jatekter]')!.getBoundingClientRect();
        return {
          sh: d.scrollHeight, sw: d.scrollWidth, ih: innerHeight, iw: innerWidth,
          kezelok, jatekter: { bal: j.left, jobb: j.right },
        };
      });
      expect(m.sh).toBeLessThanOrEqual(m.ih);
      expect(m.sw).toBeLessThanOrEqual(m.iw);
      for (const k of m.kezelok) {
        expect(k.w, k.nev).toBeGreaterThanOrEqual(48);
        expect(k.h, k.nev).toBeGreaterThanOrEqual(48);
        expect(k.x).toBeGreaterThanOrEqual(0);
        expect(k.y).toBeGreaterThanOrEqual(0);
        expect(k.x + k.w).toBeLessThanOrEqual(m.iw);
        expect(k.y + k.h).toBeLessThanOrEqual(m.ih);
      }
      for (let i = 0; i < m.kezelok.length; i++) {
        for (let j = i + 1; j < m.kezelok.length; j++) {
          const a = m.kezelok[i]!;
          const b = m.kezelok[j]!;
          const fed = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          expect(fed, `${a.nev} × ${b.nev}`).toBe(false);
        }
      }
      expect(m.jatekter.bal).toBeGreaterThanOrEqual(24);
      expect(m.jatekter.jobb).toBeLessThanOrEqual(m.iw - 24);
      await page.screenshot({ path: test.info().outputPath(`elrendezes-${meret.width}x${meret.height}.png`) });
    });
  }

  test('TC-ELR-06: gesztusvédelmi beállítások és húzás utáni scrollY = 0', async ({ page }) => {
    await betolt(page);
    const s = await page.evaluate(() => {
      const j = getComputedStyle(document.querySelector('[data-jatekter]')!);
      return {
        touchAction: j.touchAction,
        userSelect: j.getPropertyValue('-webkit-user-select') || j.userSelect,
        callout: j.getPropertyValue('-webkit-touch-callout'),
        htmlOver: getComputedStyle(document.documentElement).overscrollBehaviorY,
        bodyOver: getComputedStyle(document.body).overscrollBehaviorY,
        htmlTouch: getComputedStyle(document.documentElement).touchAction,
      };
    });
    expect(s.touchAction).toBe('none');
    expect(s.userSelect).toBe('none');
    if (s.callout) expect(s.callout).toBe('none');
    expect(s.htmlOver).toBe('none');
    expect(s.bodyOver).toBe('none');
    expect(s.htmlTouch).toBe('manipulation');

    const megakadalyozva = await page.evaluate(() => {
      const ki: Record<string, boolean> = {};
      for (const nev of ['gesturestart', 'gesturechange']) {
        const e = new Event(nev, { bubbles: true, cancelable: true });
        document.querySelector('[data-jatekter]')!.dispatchEvent(e);
        ki[nev] = e.defaultPrevented;
      }
      const sel = new Event('selectstart', { bubbles: true, cancelable: true });
      document.querySelector('.utasitas')!.dispatchEvent(sel);
      ki.selectstart = sel.defaultPrevented;
      const menu = new Event('contextmenu', { bubbles: true, cancelable: true });
      document.querySelector('[data-jatekter]')!.dispatchEvent(menu);
      ki.contextmenu = menu.defaultPrevented;
      return ki;
    });
    expect(megakadalyozva).toEqual({ gesturestart: true, gesturechange: true, selectstart: true, contextmenu: true });

    // Valódi húzást a mobil WebKit-emuláció nem tud; a görgetési kísérlet és a
    // játéktéri érintésmozgás tiltása gépi, a valódi mozdulat a TC-QA-02 (kézi).
    await page.locator('.proba-lampa').first().tap();
    const gorgetes = await page.evaluate(() => {
      scrollTo(0, 500);
      document.scrollingElement!.scrollTop = 500;
      const j = document.querySelector('[data-jatekter]')!;
      let mozgasTiltva: boolean | null = null;
      try {
        const t = new Touch({ identifier: 1, target: j, clientX: 300, clientY: 400 });
        const e = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] });
        j.dispatchEvent(e);
        mozgasTiltva = e.defaultPrevented;
      } catch {
        // A WebKit nem enged Touch-ot létrehozni szkriptből: ezt a részt a kézi QA igazolja.
      }
      return { y: scrollY, mozgasTiltva };
    });
    expect(gorgetes.y).toBe(0);
    if (gorgetes.mozgasTiltva !== null) expect(gorgetes.mozgasTiltva).toBe(true);
    else test.info().annotations.push({ type: 'kihagyva', description: 'touchmove-tiltás: a WebKit nem enged szintetikus Touch-ot – TC-QA-02 (kézi) igazolja' });
  });
});

test.describe('Tesztkapocs (D7) és generálási napló', () => {
  test('tesztkapocs nélkül nincs kiadott pálya', async ({ page }) => {
    await betolt(page, { mag: null });
    expect(await page.evaluate(() => typeof (window as unknown as { __QRF__?: unknown }).__QRF__)).toBe('undefined');
  });

  for (const rossz of ['"123"', '-1', '1.5', '4294967296', '{"mag":1}']) {
    test(`hibás tesztkapocs (${rossz}) nem kapcsol be semmit`, async ({ page }) => {
      await page.addInitScript((r) => {
        const v = JSON.parse(r) as unknown;
        (window as unknown as Record<string, unknown>).__QRF_TESZT__ =
          typeof v === 'object' ? v : { mag: v, kiad: true };
      }, rossz);
      await page.goto('');
      await expect(page.locator('[data-jatekter]')).toBeVisible();
      expect(await page.evaluate(() => typeof (window as unknown as { __QRF__?: unknown }).__QRF__)).toBe('undefined');
    });
  }

  test('azonos mag → azonos pálya; a generálási idő a konzolon', async ({ page, browser }) => {
    const infok: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'info') infok.push(m.text());
    });
    await betolt(page, { mag: 99 });
    const a = await kiadas(page);
    const p2 = await browser.newPage({ viewport: ALLO, hasTouch: true });
    await betolt(p2, { mag: 99 });
    expect((await kiadas(p2)).ujjlenyomat).toBe(a.ujjlenyomat);
    await p2.close();
    expect(infok.some((t) => t.includes('generálás') && t.includes('ms'))).toBe(true);
  });
});
