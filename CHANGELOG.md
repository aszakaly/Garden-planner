# Változások

A felületen látható változások, a legújabb elöl. A részletes fejlesztési előzmény a git logban van, a tervezési döntések a [design dokumentumban](docs/specs/2026-09-30-kerttervezo-design.md).

## 2026-12-11 – Munkalap: kódtisztítás

- **Ha a fajta adatai nem töltődnek be**, a sáv panelén hibaüzenet és *Újra* gomb jelenik meg (eddig „még töltődnek” állt ott).
- **Betöltés közben a palánta-kapcsoló és a „Javasolt dátumok visszaállítása” is szürke**, mint a többi tervmező.

## 2026-12-11 – Munkalap: három javítás

- **A sáv tervezési adatai a fajta betöltéséig nem szerkeszthetők:** addig a fajta, a vetőmag, az időszak és a dátumok szürkék. Korábban az ilyenkor végzett módosítás a fajta sortávját és tenyészidejét a növényére cserélte.
- **Napváltáskor az elhelyezésre váró (dátum vagy hely nélküli) ültetés kijelölve marad**, így a panelen a dátuma vagy a helye megadható.
- **A keresőből beszúrt új sáv ugyanolyan széles, mint a javaslatból beszúrt:** a növény alapszélességét kapja (kb. 60 cm-nyi sor), nem csak egy sort.

## 2026-11-30 – Védelem idegen weboldalak ellen

- **A Kerttervező csak otthoni hálózati címen nyílik meg:** IP-címmel, a `.local`, `.lan`, `.home` végű vagy pont nélküli géppel. Más néven „Ismeretlen címre érkezett kérés” üzenet jelenik meg; további nevek a `KERT_HOSTS` környezeti változóval engedélyezhetők.
- **Más weboldal nem módosíthatja az adatokat** a böngészőn keresztül: az ilyen kérést a szerver elutasítja.

## 2026-11-24 – Külső mentés

- **Napi mentés a szerveren kívülre:** az éles példány naponta, hajnali 3 után a 4 TB-os lemezre és a Dropboxba is ment (30 napi és 12 havi másolat).
- **A Beállítások → Mentés és adatok alatt** célonként látszik az utolsó külső mentés ideje vagy hibája, és a *Külső mentés most* gombbal azonnal indítható.

## 2026-11-23 – A ZimaOS kezdőlapján

- **A Kerttervező és a Kerttervező – teszt a ZimaOS saját alkalmazásai lettek:** a ZimaOS kezdőlapján saját ikonnal látszanak, onnan megnyithatók, leállíthatók és elindíthatók, és megjelennek a memória-, CPU- és hálózati statisztikákban. Az adatok és a címek nem változtak.

## 2026-11-21 – Futtatás ZimaOS-en

- **Az alkalmazás az otthoni ZimaOS-szerveren fut**, egy éles (`:4321`) és egy teszt (`:4322`) példányban, saját adatbázissal. Új verzió előbb a tesztre, majd ugyanaz élesre kerül; az adatbázis tartalma közben megmarad.
- **A teszt példányon narancs „TESZT” csík** van a képernyő tetején, és a böngészőfül címe „Kerttervező – teszt”.
- **A Beállítások alján látszik a futó verzió.**
- Régebbi verzió nem indul el olyan adatbázison, amelyet egy újabb verzió már átalakított; magyar üzenet jelzi, mi a teendő.

## 2026-11-10 – Súgó

- **Súgó menüpont** az Adatok csoport végén: felhasználói kézikönyv négy fejezetben (Kezdés, Tervezés februárban, A kertben telefonról, Bevásárlólista), lépésenként, képernyőképekkel. A tartalomjegyzékből a fejezetre ugrik; a képek koppintásra eredeti méretben, görgethetően nyílnak.
- **Bemutatóvideó** a Súgó tetején: két és fél perc, feliratokkal és halk zenével, narráció nélkül.
- A Beállítások → Források alatt a videó zenéjének forrása.

## 2026-11-09 – Kert alaprajza

- **Alaprajz a Kert oldalon:** a kert méretarányos, rácsos rajza, rajta az ágyások a nevükkel és a sorok irányával. A kert hossza és mélysége a Kert adatai lapon adható meg.
- **Húzással elhelyezhető ágyások:** az „Elhelyezésre vár” sávból és a rajzon belül is; az ágyás 10 cm-es lépésekben illeszkedik. Húzás közben látszik a távolság a szomszédig és a kert széléig.
- **Forgatás** 0° és 90° között az R billentyűvel (húzás közben is) vagy a „Forgatás” gombbal; „Levétel a rajzról” az elhelyezetlenek közé teszi vissza.
- **Átfedés nincs:** a másikra vagy a kerten kívülre húzott ágyás piros, elengedéskor visszaugrik, és üzenet jelzi, mibe ütközik. A kert nem állítható kisebbre, és az ágyás nem nagyobbítható úgy, hogy ütközzön.
- **Piszkozat:** a módosítás a „Mentés”-sel (vagy Cmd+Enter) íródik; mentetlen módosításnál az oldal elhagyása előtt rákérdez.
- Dupla kattintásra (telefonon koppintásra) az ágyás munkalapja nyílik. Telefonon az alaprajz csak nézet.
- Az ágyás helye és elforgatása kikerült a szerkesztő lapról: egyetlen helye az alaprajz. Az archív ágyások nem látszanak, és nem foglalnak helyet.

## 2026-10-11 – Ágyás-munkalap

- **Az ágyás oldala a tervezés munkalapja:** ágyáskép és sávlista, mellette egy panel, amely a kijelöléshez igazodik. Kijelölés nélkül az ágyás áttekintése (vetésforgó, figyelmeztetések, elhelyezésre váró ültetések, szabad helyek, kihasználtság), szabad helyre kattintva javaslatok, sávra kattintva az ültetés minden tervezési adata. A Kiosztás lap és az ágyásból nyíló „Mi kerülhet ide?” lap megszűnt.
- **Piszkozat és mentés-sáv:** minden módosítás egyben, a „Mentés”-sel (vagy Cmd+Enter) íródik; a sáv a kerülendő jelzések számát is mutatja. Mentetlen módosításnál az oldal elhagyása, az évváltás és a böngészőlap bezárása előtt rákérdez.
- **Javaslat a kijelölt helyre és napra,** előnézettel az ágyásképen; a keresőben bármelyik növény felvehető. Szabad hely nélkül az új sor a kijelölt sor után kerül, a többi arányosan enged.
- **„Ezen a helyen [év]”:** mi áll a sáv helyén előtte és utána; „+ Elővetemény” és „+ Utána” javaslat erre a helyre és időre (pl. a fokhagyma után).
- **„Mi kerülhetne ide helyette?”:** csere a hely és a szélesség megtartásával, a figyelmeztetés eltűnik.
- **Tervezési adatok a panelen:** növény, fajta (új fajta is), vetőmag, időszak és módszer, dátumok, sorok, tőszám, megjegyzés; a kapcsolt sávokra is átkerül.
- **Újravetés a munkalapon:** a további vetések azonnal megjelennek (ugyanoda, ha az előző addigra lekerül, különben mellé), és egy sorozatként mentődnek.
- **Tény és napló:** a munkalapról az ültetési lap Terv fül nélkül nyílik; a megkezdett ültetés törlése is itt van.
- **Belépések:** az Éves terv ágyásban álló ültetései és a Figyelmeztetések a munkalapot nyitják, kijelölve; a vissza gomb a kiinduló oldalra visz.
- **Telefonon** a panel alsó lap, az időválasztó szegmentált vezérlő, az Elvetés és a Mentés az eszköztárban.
- Ha egy módosított ültetést közben máshol töröltek, a mentés-sáv kiírja, és „Elvetés és frissítés” gombot ad.
- A törölt ültetés azonosítója többé nem kerül újra kiosztásra; az adatbázis-frissítés előtt a program mindig mentést készít.

## 2026-10-07 – Ágyás kiosztása

- **Kiosztás** az ágyás oldalán: a sorok húzással és ablakszerű fogantyúkkal méretezhetők; ha egy sáv a szomszédjába ütközik, a szomszéd enged.
- Elő-, fő- és utóvetemény választó (vagy tetszőleges nap): a lap mindig azt mutatja, ami azon a napon az ágyásban áll.
- Új sávhoz elég a növényt kiválasztani: a dátumok a vetési naptárból, a szélesség a sortávból jön. Ha nincs szabad hely, minden sor arányosan enged; a „Még egy sáv ebből” másolata a sorok végére kerül (így lesz paradicsom–bazsalikom–paradicsom).
- Elővetemény a fővetemény helyén is felvehető: a helyütközést egykattintásos javítás oldja fel (a korábbi hamarabb szabadul fel, vagy a későbbi később kezdődik).
- Szétvágás hosszában, sávlista léptetőkkel és áthúzható (billentyűvel is mozgatható) sorokkal, telefonon is.
- A szomszédos sávok határán zöld vagy piros vonal jelzi a társítást.
- A sorszám a sáv szélességével együtt változik, a sűrűbb sorok sűrűk maradnak.
- Kapcsolt sávok: az ültetési lapon a fajta, a vetőmag, a módszer és a dátumok módosítása az azonos ágyásban, azonos dátumokkal álló sávokra is átkerül (kikapcsolható).

## 2026-10-02 – Ágyás másolása: javítások

- A másolat a használati éveket nem veszi át: az új ágyás az idei évtől használatban van, akkor is, ha a minta már megszűnt.
- Több ágyás egyszerre nem kap kertbeli helyet (a lap el is rejti a mezőit), mert nem állhatnak ugyanott.
- Érvénytelen darabszámnál (pl. 60) és túl hosszú sorszámozott névnél a lap kiírja, mi a gond.
- Mentés közben a Cmd+Enter már nem küldi el másodszor a lapot (korábban így kétszer jöhetett létre egy adag ágyás).
- Nagyon hosszú sorszámú névnél a sorszámozás nem fagy le.

## 2026-10-01 – Ágyás másolása

- **Minta új ágyáshoz:** az „Új ágyás” lapon egy meglévő ágyás kiválasztásával betöltődik annak mérete, típusa és adottságai. Az ültetései, az előzményei, a naplója és a kertbeli helye nem másolódnak.
- **Több egyforma ágyás egyszerre:** a „Darabszám” mezővel egy lépésben legfeljebb 50 ágyás vehető fel, a létrejövő nevek előnézetével.
- **Sorszámozott nevek:** a program a név utolsó számát lépteti („Emelt ágyás 1” → „Emelt ágyás 2”, „7.” → „8.”, „1. ágyás” → „2. ágyás”), a már foglalt neveket kihagyja.
- **Másolás gomb** az ágyás oldalán: ugyanezt a lapot nyitja meg, az adott ágyással mintaként.

## 2026-10-01 – Következő év és kényelmi funkciók

- Tervév állapottal és jegyzettel; az évelők átvitele a következő évre.
- „Mi kerülhet ide?” javaslatok ágyásonként: a vetésforgó, a szomszédok, a vetőmagkészlet és a korábbi értékelések alapján.
- Mentés: automatikus és kézi mentés, JSON export és visszatöltés.
- Főképernyőre tehető alkalmazás (PWA) és dupla kattintással indítható `Kerttervező.command`, amely a már futó fejlesztői szervert is felismeri.

## 2026-10-01 – Első teljes változat (MVP)

- Törzsadatok: kb. 55 gyakori növény magyar vetési naptárral, fajtákkal és társítási adatokkal.
- Vetőmagkészlet, kert és ágyások, éves terv sávos elhelyezéssel és idővonallal.
- Vetésforgó- és társítás-ellenőrzés, a múltbeli évek gyors rögzítésével.
- Feladatok és naptár, tényleges dátumok, szezonvégi értékelés és kereshető napló.
