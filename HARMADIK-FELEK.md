# Harmadik felek összetevői

A QR-feladványok saját kódja MIT-licencű (lásd a repó `LICENSE` fájlját, szerző: vinterpeter).

Ez a lista a buildbe kerülő, máshonnan átvett könyvtárakat és grafikákat sorolja fel, licenccel és forrásmegjelöléssel. A licencoldal (`/licencek/`) buildkor ebből a fájlból készül.

## Könyvtárak

### qrcode-generator

A nyomtatóoldal QR-kódjait a böngészőben, helyben készíti.

- Szerzői jog: © 2009 Kazuhiko Arase.
- Licenc: MIT.
- Forrás: a `qrcode-generator` 2.0.4 npm-csomag, a buildbe csomagolva.
- A „QR Code” a DENSO WAVE INCORPORATED bejegyzett védjegye.

### jsqr (csak teszteléshez)

A tesztek ezzel olvassák vissza a nyomtatóoldal QR-kódjait; a kirakott oldalba nem kerül be.

- Szerzők: Cosmo Wolfe és közreműködők (a csomag szerint).
- Licenc: Apache License 2.0.
- Forrás: a `jsqr` 1.4.0 npm-csomag (fejlesztői függőség).

## Grafikák

### Twemoji

A számzár tárgyikonjai (alma, csillag, labda, hal, virág, autó, lufi, katica, eper) és a nyomtatható kártyák ikonjai (robot, villanykörte, csatlakozó, iránytű, fonalgombolyag, zseblámpa, lakat, „abc”, ajándék) a Twemoji grafikái.

- Szerzői jog: © Twitter, Inc. és más közreműködők; a projektet ma a jdecked/twemoji folytatja.
- Licenc: Creative Commons Attribution 4.0 International (CC-BY 4.0).
- Forrás: az `@twemoji/svg` 15.0.0 npm-csomag (a csomagolás MIT licencű, © 2023 Samuel Kopp).
- A buildbe csak a ténylegesen használt SVG-k kerülnek, változtatás nélkül.
