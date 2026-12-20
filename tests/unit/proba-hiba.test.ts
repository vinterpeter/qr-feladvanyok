import { expect, it } from 'vitest';

// KH18 bizonyítéka (terv 7.): a CI `workflow_dispatch` `proba_hiba=true` bemenete
// QRF_PROBA_HIBA=1-et ad, ekkor ez a teszt szándékosan bukik, és a kirakás elmarad.
it('próba-hiba kapcsoló (csak QRF_PROBA_HIBA=1-re bukik)', () => {
  expect(process.env.QRF_PROBA_HIBA === '1', 'szándékos próba-hiba (KH18)').toBe(false);
});
