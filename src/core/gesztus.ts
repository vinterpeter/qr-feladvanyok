/**
 * Gesztusvédelem (terv 6., KH11): a játéktéren nincs nagyítás, kijelölés,
 * görgetés és frissítő lehúzás. CSS-oldalon az alap.css (`touch-action`,
 * `user-select`, `overscroll-behavior`) dolgozik; az iOS a viewport-tiltást
 * figyelmen kívül hagyhatja, ezért itt a JS-védelem is.
 */

export function gesztusVedelem(jatekter: HTMLElement, doc: Document = document): () => void {
  const tilt = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };
  const tobbUjj = (e: TouchEvent) => {
    if (e.touches.length > 1 || jatekter.contains(e.target as Node)) tilt(e);
  };
  const aktiv = { passive: false } as const;
  const lista: Array<[EventTarget, string, EventListener]> = [
    // Safari nagyítási gesztusa (csippentés) bárhol az oldalon.
    [doc, 'gesturestart', tilt],
    [doc, 'gesturechange', tilt],
    [doc, 'gestureend', tilt],
    // Többujjas mozdulat bárhol, egyujjas húzás a játéktéren: se görgetés, se nagyítás.
    [doc, 'touchmove', tobbUjj as EventListener],
    // Szövegkijelölés és hosszan nyomásra felugró menü.
    [doc, 'selectstart', tilt],
    [jatekter, 'contextmenu', tilt],
    [jatekter, 'dblclick', tilt],
  ];
  for (const [cel, nev, cb] of lista) cel.addEventListener(nev, cb, aktiv);
  doc.documentElement.classList.add('feladvanyoldal');
  return () => {
    for (const [cel, nev, cb] of lista) cel.removeEventListener(nev, cb);
    doc.documentElement.classList.remove('feladvanyoldal');
  };
}
