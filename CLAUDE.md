# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## A projekt

Kerttervező: saját használatú kert- és veteményes-tervező és kertészeti napló. Magyar felület Apple Emlékeztetők stílusban, helyi Node-szerverrel; telefonról az otthoni Wi-Fi-n érhető el (PWA). A termékdöntések forrása a [design dokumentum](docs/specs/2026-09-30-kerttervezo-design.md); az MVP utáni bővítések döntései a végén, a „Bővítések az MVP után” szakaszban vannak. A felületen látható változások a [CHANGELOG.md](CHANGELOG.md)-be kerülnek, dátum szerinti fejezetekbe.

Minden szöveg magyar: a felület, a hibaüzenetek (a szerver üzenetei közvetlenül megjelennek), a kódkommentek, a tesztnevek és a commitüzenetek is.

## Parancsok

Node.js 24+ kell (a beépített `node:sqlite` miatt).

```bash
npm run dev           # felület :5173, API :4321, data/garden.db
npm run dev:sandbox   # felület :5180, API :4331, data/sandbox.db
npm run dev:uitest    # felület :5190, API :4341, data/uitest.db
npm start             # build + éles mód: a Fastify szolgálja ki a dist/client-et is (:4321)
npm test              # Vitest: src/**/*.test.ts és tests/unit/**/*.test.ts
npx vitest run src/shared/domain/beds.test.ts   # egy tesztfájl
npx vitest run -t "sorszám"                     # tesztnév szerint
npm run test:e2e      # Playwright: buildel, saját szerver :4351-en, üres data/e2e/garden.db
npm run typecheck     # tsc --noEmit (külön linter nincs)
npm run sugo          # a Súgó képernyőképei a mintakertből (:4361, data/sugo/)
npm run sugo:video    # a Súgó bemutatóvideója (ffmpeg kell)
npm run zima:allapot              # a ZimaOS-szerver két példányának verziója és állapota
npm run kiadas:teszt -- 1.2.0     # kiadás a tesztre (ág próba-image-e: ag-<ágnév>)
npm run kiadas:eles -- 1.2.0      # kiadás élesre (csak a teszten már futott verzió)
```

**Adatbiztonság:**
- A `data/garden.db` a felhasználó valódi adatbázisa, a `data/sandbox.db` a homokozója. Ezekbe soha ne írj tesztadatot.
- A felhasználó saját portjain (5173/4321, 5180/4331) ne indíts szervert.
- Saját kipróbáláshoz a `dev:uitest` példányt használd: a `.claude/launch.json`-ban `kerttervezo-uitest` néven, a `data/uitest.db` adatbázissal.
- Az e2e teszt mindig a `data/e2e/` mappát használja.

A szerver a `KERT_PORT` és a `KERT_DB` környezeti változóból olvassa a portot és az adatbázist. A `requestGuard.ts` csak otthoni hálózati címre érkező kérést fogad (IP, localhost, pont nélküli, `.local`/`.lan`/`.home`/`.home.arpa`/`.internal` név, további nevek: `KERT_HOSTS`), írásnál pedig az `Origin`-nek egyeznie kell a Host-tal. Indításkor automatikus mentést készít az adatbázis melletti `backups/` mappába (legfeljebb 6 óránként, az utolsó 30 marad meg). Ha a `KERT_KULSO_MENTES` (`név=mappa,…`) meg van adva, a `db/externalBackup.ts` naponta, 03:00 után a célokra is ment (`napi/`, `havi/`, 30+12 megőrzés); csak jelölőfájllal (`.kerttervezo-mentes-cel`) rendelkező célra ír, az állapot az adatbázis melletti `kulso-mentes.json`-ban.

Az e2e teszt alapból a gépre telepített Chrome-ot használja (`channel: 'chrome'`); `PW_CHANNEL=chromium` esetén a Playwright saját böngészőjét.

## Architektúra

Egyetlen TypeScript projekt három réteggel; a `@shared/*` alias a `src/shared`-re mutat (Vite és Vitest is).

### `src/shared/` – közös, tiszta logika

- **Tartalom:**
  - `types.ts`: típusok.
  - `schemas.ts`: zod bemeneti sémák. Ezekkel validál a szerver, és ezekből jönnek a kliens űrlaptípusai is.
  - `labels.ts`: az enum-értékek és a magyar feliratuk.
  - `text.ts`: magyar ragozási segédek, pl. `yearIn` („2025-ben”).
  - `domain/`: mellékhatás nélküli domain-logika, egységtesztekkel.
- **Közös használat:** a domain-logikát a kliens és a szerver ugyanúgy hívja. Például a `numberedNames`-t az ágyás-lap előnézete és a szerver tömeges ágyásfelvétele is használja.
- **Ellenőrzések:** a vetésforgó- és társítás-ellenőrzés a **kliensen** fut, a `features/plan/useChecks.ts` hívja a `domain/plantingChecks.ts`-t. Bemenete a kliensre letöltött ültetés-előzmény és a törzsadatok.
- **Feladatok:** a `domain/tasks.ts` determinisztikusan, stabil kulccsal generálja őket a tervből. Az adatbázisban csak az állapotuk van (`task_state`: elvégezve, áthelyezve); a saját feladatok külön táblában (`custom_task`).
- **Dátumok:** mindenhol `ÉÉÉÉ-HH-NN` szövegként. A vetési ablakok `HH-NN` formájúak, az évhatáron átnyúlóknál `year_offset`-tel.
- **Kiosztás:** a `domain/layout.ts` a munkalap kiosztásának tiszta logikája (méretezés a szomszéd engedésével, szétvágás, az új sáv helye – `insertPlacement` – és arányos helycsinálás, szabad helyek a napon, elő-, fő- és utóvetemény, újravetés helye, kapcsolt ültetések, ütközésjavítás). A javaslatmotor (`domain/suggestions.ts`) a kijelölt helyre, napra, elő- vagy utóveteménynek, cserének és beszúrásnak is rangsorol. A „megkezdett vagy rögzített” ültetés közös feltétele a `domain/plantings.ts` `startedOrRecorded` függvénye.

### `src/server/` – Fastify + node:sqlite

- **Felépítés:**
  - `app.ts` a `buildApp`-ban regisztrálja a `routes/*.ts` gyárfüggvényeket (`(db) => plugin`) a `/api` előtag alá.
  - Az SQL a `repos/*.ts`-ben van, szinkron `DatabaseSync`-kel.
  - Éles módban a `clientDir` statikus kiszolgálás, SPA-visszaeséssel az `index.html`-re.
- **Hibakezelés:**
  - A route-ok a `séma.parse(req.body)` hívással validálnak; a `ZodError` automatikusan 400-as választ ad, `issues` listával.
  - Más hibakódhoz `HttpError(status, magyar üzenet)`, a `db/helpers.ts`-ből.
- **Segédfüggvények (`db/helpers.ts`, `db/index.ts`):**
  - Az `insert`/`update` objektumból épít SQL-t. Az `update` kihagyja az `undefined` mezőket, ezért a teljes cserét végző PUT-nál a hiányzó opcionális mezőket kifejezetten `null`-ra kell állítani; minta: `updateBed`.
  - A `transaction()` (`db/index.ts`) nem ágyazható egymásba.
  - A `repos/plantings.ts` tranzakció nélküli belső függvényei (`insertPlantings`, `replacePlanting`, `removePlantings`) a tömeges mentéshez kellenek: a `POST /api/plantings/batch` ezeket fogja össze egyetlen tranzakcióba. Az azonos `series_key`-ű elemek egy újravetés-sorozatba kerülnek.
- **Migrációk:**
  - Számozott SQL-fájlok a `db/migrations/`-ben, induláskor sorban futnak le; ha van futtatandó, előtte mindig mentés készül. Mindegyik külön tranzakcióban fut, kikapcsolt idegenkulcs-ellenőrzéssel, utána `foreign_key_check` jön, így a táblák újraépítése is megengedett (minta: `005_planting_autoincrement.sql`).
  - A seed csak üres adatbázisra fut (`seedIfEmpty`), ezért a seed-adatok változását a meglévő adatbázisokba migrációval kell átvinni; minta: `004_plant_source.sql`.
- **JSON export/import (`db/exchange.ts`):**
  - Új táblát fel kell venni az `EXPORT_TABLES`-be, függőségi sorrendben.
  - Az export a legutóbbi migráció fájlnevét írja be `schema`-ként. Újabb sémájú fájl nem tölthető be; régebbinél a hiányzó oszlopok alapértéket kapnak.
  - A visszatöltés teljes csere, és újraépíti a `journal_fts` indexet is.
- **API-tesztek:** `openDatabase(':memory:')` + `seedIfEmpty` + `buildApp({ db })`, majd `app.inject(...)`.

### `src/client/` – React 19 + Vite + React Router + TanStack Query

- **Útvonalak:** az `App.tsx`-ben, magyar elérési utakkal (`/het`, `/terv`, `/agyas/:id`, `/novenyek`, `/kert`, `/beallitasok` …). A funkciók a `features/<terület>/` mappákban vannak.
- **Lekérdezések** (`lib/queries.ts`):
  - Minden kulcs a `qk` objektumban van, és **hierarchikus**: a feladatok, az előzmények és az átvitel kulcsai a `['plantings', …]` alá tartoznak, így a `qk.plantings` érvénytelenítése ezeket is frissíti.
  - Írás a `useApiMutation(fn, [érvénytelenítendő kulcsok])` hookkal, a `lib/api.ts` fetch-burkolóján keresztül.
- **Tervezési év:** a kiválasztott év a `YearProvider`/`useYear` állapota (`lib/year.tsx`, localStorage-ban).
- **Ágyás-munkalap** (`features/garden/workspace/`): az ágyás oldala a tervezés helye. A `useBedWorkspace` tartja az állapotot: a piszkozatot (`features/garden/layoutDraft.ts`: negatív azonosítójú új ültetések, sorszám-alap, újravetés ideiglenes sorozatkulccsal, a mentendő különbség a `POST /api/plantings/batch`-hez), a napot, a kijelölést és a piszkozatra futó ellenőrzéseket; a React nélküli, egységtesztelt részei (kijelölés napváltáskor, a beszúrt sáv szélessége, „Ezen a helyen” lánc, a javaslatlista kérése) a `workspace/workspaceLogic.ts`-ben vannak. A panelek: `OverviewPanel` (kijelölés nélkül), `SuggestPanel` (javaslatok), `StripPanel` (a sáv tervezési adatai). Az ültetési lap és a panel közös űrlaplogikája a `features/plan/plantingForm.ts`; a munkalapról a lap Terv fül nélkül nyílik (`actualOnly`). Az ágyáshoz kötött belépések a `workspace/openPlanting.ts`-sel nyitják a munkalapot (`/agyas/:id?ultetes=…`, `?javaslat=1`).
- **Szerkesztés:** a `components/ui/Sheet.tsx` modális lapon történik. A Cmd/Ctrl+Enter megerősít, az Escape bezár, és mindig csak a legfelső lap kezeli a billentyűket. Az űrlapsorok a `Form.tsx` építőelemei (`FormGroup`, `FormRow`, `NumberInput` …). Az e2e teszt `field()` segédje a `FormRow` felirata alapján találja meg a mezőket.
- **Stílus:** CSS modulok és a `styles/tokens.css` változói (iOS rendszerszínek), csak világos téma.

### Egyéb

- **Seed-adatok:** a `seed/*.json`. A `seed/companions.json` társítási adatai a `scripts/build-companions.ts` kimenetei (`npx tsx scripts/build-companions.ts`), a Wind River Greens Plant Variety Database alapján, CC BY 4.0 licenccel; a forrásmegjelölés a README-ben és a Beállítások → Források oldalon van.
- **E2E teszt:** az `e2e/garden-flow.spec.ts` egyetlen hosszú teszt a design dokumentum 14. pontjának folyamatára, a végén az ágyás-munkalap elfogadási eseteivel. A böngésző órája 2027-03-15-re van rögzítve, `hu-HU` lokalizációval, Budapest időzónával.
- **Súgó** (`features/help/`): a kézikönyv szövege a `HelpPage.tsx`-ben, a képek és a videó a `public/sugo/`-ban. Mindkettőt a `scripts/sugo/` szkriptjei készítik a mintakertből (`mintakert.ts`), rögzített órával (2027-02-15, 2027-05-10); ha a bemutatott felület változik, futtasd újra őket. A képek mérete a `shotSizes.json`-ba kerül.
- **ZimaOS:** a `Dockerfile` és a `zimaos/kerttervezo-eles|teszt.yml` ZimaOS-alkalmazásleírás (a verzió helyén `__VERZIO__`) az otthoni szerverre; a `scripts/zima/szerver.sh` a `casaos-cli app-management install|apply` paranccsal telepíti és frissíti őket; az éles és a teszt példány adatai a `/DATA/AppData/kerttervezo/eles|teszt` alatt. Az image-et a `.github/workflows/image.yml` építi (típusellenőrzés, egységtesztek, füstpróba), az `image-takaritas.yml` hetente takarítja (a törölt ágak `ag-*` image-ei és a címke nélküli maradékok mennek, a kiadásokból a három legújabb marad meg; az éles ne maradjon kettőnél több kiadással a teszt mögött), a `scripts/zima/` parancsai SSH-n rakják ki; a szerver címe és a külső mentés csatolási pontjai (`ZIMA_LEMEZ`, `ZIMA_DROPBOX`) a git alá nem kerülő `scripts/zima/.zima`-ban. A szerveren futó éles adatbázisba se írj tesztadatot; próbához a teszt példány (`:4322`) használható. Új migráció csak bővítő legyen: a régebbi kód újabb sémán nem indul el (`migrate` a `db/index.ts`-ben).
- **Indító:** a `Kerttervező.command` dupla kattintással indítja az éles módot, és felismeri, ha már fut egy fejlesztői szerver.

## Munkamódszer

Nagyobb funkciónál (a 2026-10-es „Ágyás kiosztása” tapasztalatai alapján):

- **Tervezés:** a viselkedést 2–3 konkrét felhasználói esettel rögzítjük a felhasználóval (pl. paradicsom–bazsalikom–paradicsom egy 80 cm-es, hosszában futó soros ágyáson). A nyitott szabályok a tervezéskor dőlnek el, nem javítókörökben. A terv rövid: döntések, felületek, elfogadási esetek, kód nélkül, 3–4 nagyobb lépésben.
- **Megvalósítás:** alapból a fő sessionben. Alügynök csak jól elkülönülő, gépies részre jár, olcsóbb modellel. Az első lépés végére legyen végigkattintható változat a `kerttervezo-uitest` példányon, hogy a felhasználó korán kipróbálhassa.
- **Ellenőrzés:** egy átnézés egy nagyobb egység végén, nem lépésenként. Nézi a kódot, a háttérfolyamatokat (adatírás, API-szerződés, tranzakció, migráció, export és visszatöltés), és végigjátssza a felhasználói eseteket. Csak ellenőrzött, konkrét esettel alátámasztott találat számít; darabszám-korlát nincs, a lista súlyosság szerint rendezett.
- **Súlyosság:**
  - *Kritikus:* az alapműködés sérül, akkor is, ha a felhasználó nem látja (adatvesztés, hibás adatbázis-írás, elromló mentés vagy API-hívás, tranzakció-, migráció-, export- vagy visszatöltési hiba, biztonság).
  - *Fontos:* hibás működés a felhasználónál (rossz eredmény, elakadás), vagy rejtett hiba, ami később adathibához vezet.
  - *Kisebb:* ritka vagy elméleti eset, rossz üzenet, kényelmetlenség.
  - *Csiszolás:* kódtisztaság, duplikáció, apró teljesítménygond; csak a lista végén, soronként.

  Minden találatnál: mit érint (adat, folyamat vagy felület), a konkrét eset, és a javítás mérete (kicsi, közepes vagy nagy).
- **Javítás:** egyetlen javítókör. A kritikusokat azonnal javítom, a többiről a lista alapján a felhasználó dönt. Ha egy javítás–átnézés kör ismétlődni kezdene, jelzem és megállok.
- **Commitok és pull request:**
  - Minden munka saját ágon folyik, a `main`-re közvetlenül nem pusholok. Lépésenként egy commit, a javításokkal együtt; az ág közben is felkerül a GitHubra.
  - Az egység végén pull requestet nyitok a `main` felé (`gh pr create`). A leírásban: a cél, a lépések (commitonként), a tesztek (automata és kézi), a döntések és a nyitott tételek; a záró összefoglaló ugyanez. Ha a PR GitHub-issue-t old meg, a leírásba kerüljön `Closes #szám` sor (issue-nként egy), hogy az összevonás lezárja.
  - A felhasználó a GitHubon „Squash and merge”-dzsel vonja össze: a `main`-re egy commit kerül, a PR számával. Utána az ág törölhető, mert a PR megőrzi a lépésenkénti commitokat és a leírást.
  - Kisebb módosítás (pl. dokumentáció) is ágon és PR-ral megy.
- **Összefoglaló** minden nagyobb egység végén, tömören (kb. 10 sor):
  - mi készült el, felhasználói szemmel;
  - a tesztek: automata és kézi próba;
  - mit javítottam magamtól, és miért;
  - a nyitott döntések és a találati lista;
  - a hozzávetőleges költség (alügynök-futások) és a következő lépés.
