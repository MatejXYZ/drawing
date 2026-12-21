### Popis

Cílem projektu je vytvořit jednoduchý editor pro kresbu s lokálním úložištěm obrázků.
Editor je vytvořen přes canvas a pointer události, galerie přes IndexedDB, aplikace podporuje navigaci mezi editorem a historií.
Kresba podporuje změnu barvy a velikosti štětce. Obrázky lze v galerii rozkliknout anebo smazat

### Postup

Aplikace je rozdělená do několika jednoduchých modulů. `js/editor.js` řeší kreslení do canvasu a ovládací prvky editoru,
`js/gallery.js` vykresluje uložené obrázky a obsluhuje modal, `js/navigation.js` přepíná jednotlivé stránky přes URL parametr
a `js/database.js` ukládá obrázky do IndexedDB.

### Funkčnost

- kreslení do canvasu pomocí pointer událostí
- změna barvy a velikosti štětce
- přepínání mezi štětcem a gumou
- uložení obrázku do galerie v IndexedDB
- stažení obrázku jako `.png`
- otevření obrázku v galerii a jeho smazání
- navigace mezi editorem a galerií včetně tlačítek zpět/vpřed
- indikace offline stavu a zvuková odezva po akci

### Spuštění

např. `python3 -m http.server 8000`.

### Nasazeno

https://simecmat.site/

### Kde a jak jsem se pokusil splnit požadavky ("/" značí že nepotřebuje vysvětlení)

| Kategorie   | Požadavek                                                           | Kde / jak je řešen                                                                                                                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dokumentace | cíl projektu, postup, popis funkčnosti, komentáře ve zdrojovém kódu | /                                                                                                                                                                                                                                                                     |
| HTML5       | validní použití HTML5 doctype                                       | Validátor prošel editor i gallery.                                                                                                                                                                                                                                    |
| HTML5       | sémantické značky                                                   | Nebudu hodnotit.                                                                                                                                                                                                                                                      |
| HTML5       | grafika - SVG / Canvas                                              | /                                                                                                                                                                                                                                                                     |
| HTML5       | média - audio/video                                                 | V `index.html` je `<audio id="editor-action-sound">` se zvukem akce.                                                                                                                                                                                                  |
| HTML5       | formulářové prvky, validace, typy, placeholder, autofocus           | `index.html` používá `color`, `range`, `number`, `radio`; `js/editor.js` řeší validaci přes `min`, `max`, `required`, `setCustomValidity()`, `reportValidity()`. `size2` má `placeholder`, slider má `autofocus`.                                                        |
| CSS         | pokročilé selektory, pseudotřídy, kombinátory                       | V `css/common.css`, `css/editor.css`, `css/gallery.css`, `css/nav.css` jsou např. `*::before`, `*:not(dialog)`, `nav > a`, `label[for="brush"]`, `:hover`, `:focus-visible`, `:disabled`.                                                                                             |
| CSS         | CSS3 transformace 2D/3D                                             | např. `transform: translate(...)` u toastu v `css/common.css`.                                                                                                                                                                                                            |
| CSS         | CSS3 transitions / animations                                       | /                                                                                                                                                                                                                                                                     |
| CSS         | media queries                                                       | /                                                                                                                                                                                                                                                                     |
| CSS         | nested CSS                                                          | /                                                                                                                                                                                                                                                                     |
| JavaScript  | OOP přístup, prototypová dědičnost, jmenné prostory                 | OOP je hlavně v `js/gallery.js` přes `class GalleryModal` a `class GalleryItem extends HTMLElement`; dědičnost je vidět právě na webové komponentě. Jako jednoduché rozdělení odpovědností slouží ES moduly (`js/editor.js`, `js/gallery.js`, `js/navigation.js`, `js/database.js`). |
| JavaScript  | použití frameworku nebo knihovny                                    | Úmyslně nepoužito.                                                                                                                                                                                                                                                    |
| JavaScript  | použití pokročilých JS API                                          | `js/database.js` používá IndexedDB a `localStorage`; `js/editor.js` používá Canvas API, Pointer Events a export obrázku; `js/gallery.js` používá `URL.createObjectURL()`; `js/navigation.js` pracuje s History API a stavem připojení.                                            |
| JavaScript  | funkční historie                                                    | `js/navigation.js` používá `history.pushState()` a `popstate`, takže fungují tlačítka zpět/vpřed mezi `?page=index` a `?page=gallery`.                                                                                                                                   |
| JavaScript  | ovládání médií                                                      | `js/toast.js` přehrává zvuk přes `audio.play()` po úspěšné akci.                                                                                                                                                                                                         |
| JavaScript  | offline aplikace                                                    | `js/navigation.js` reaguje na `online` / `offline` události a ukazuje `#offline-indicator`.                                                                                                                                                                              |
| JavaScript  | práce s SVG                                                         | `js/editor.js` vytváří SVG kurzor dynamicky přes `document.createElementNS(...)` a mění jeho atributy podle velikosti štětce.                                                                                                                                            |
| JavaScript  | webová komponenta                                                   | `js/gallery.js` definuje vlastní element `gallery-item`.                                                                                                                                                                                                                 |
| Ostatní     |                                                                     | Nebudu hodnotit                                                                                                                                                                                                                                                       |
