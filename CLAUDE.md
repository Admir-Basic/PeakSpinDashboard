@AGENTS.md

# PeakSpin dashboard: upute za Claude Code

Admin panel za PeakSpin (Next.js 16 + shadcn/ui): pravila (RuleSet) za Peaks, Spin Yamb, FreeCell, Spider i Kockice, nivoi, kampanje i priča, simulacija, mečevi, nagrade, misije, sezone, turniri, kontakt.
Komunikacija je na bosanskom. Kod i nazivi mogu biti na engleskom, komentari su na bosanskom.

Ovo je jedan od četiri odvojena repozitorija: `app`, `backend`, `dashboard`, `website`. Lokalno stoje jedan pored drugog.

## Zajednički paketi (kopija!)
`packages/` je kopija zajedničkih paketa (ista u `app/packages` i `backend/packages`). Kopije moraju biti identične.
Poslije izmjene u `packages/`: `pnpm shared:push`; provjera: `pnpm shared:check`. Šeme pravila su u `packages/rules-schema` (Zod, `.meta(m(...))`).

## Komande
```bash
pnpm install
pnpm dev           # http://localhost:3100 (treba backend: u ../backend `pnpm start`)
pnpm build && pnpm start
pnpm typecheck
pnpm lint
```

## Bitne napomene
- Dashboard priča samo sa admin API-jem backenda (`/admin/*`, header `x-admin-token`). Server akcije su u `src/lib/api.ts`, pa token nikad ne ide u browser. Env: `GAME_SERVER_HTTP`, `ADMIN_TOKEN` (vidi `.env.example`).
- Prijava: `DASHBOARD_PASSWORD` (+ opcionalno `DASHBOARD_SECRET`). `src/proxy.ts` (Next 16 "proxy" = nekadašnji middleware) vodi sve bez sesije na `/login`; `src/lib/session.ts` potpisuje kolačić (HMAC, 12 h). Bez lozinke je u razvoju otvoren, a u produkciji zaključan. `call()` u `api.ts` još jednom provjerava sesiju.
- Izgled (2026-11-28): tema svijetla / tamna / kao sistem (PeakSpin plava i zlatna, tamna kao pozadina igre; boje u `src/app/globals.css`, `color-scheme` pa i kalendar i scrollbar prate temu) i sidebar koji se sklapa na ikonice (dugme dole ili Ctrl/Cmd + B, tooltipovi). Oboje u kolačićima `admin-theme` / `admin-sidebar` (`src/lib/prefs.tsx`; imena u `src/lib/prefs-shared.ts`, jer server komponenta iz 'use client' modula ne dobije vrijednost), layout ih čita, pa nema treptanja. Stranice koriste cijelu širinu, zaglavlje je `PageHeader` (`src/components/page-header.tsx`: naslov, oznake, opis, akcije; lijepi se za vrh). Padajući meni je `Dropdown` (`src/components/ui/dropdown.tsx`, base-ui Select), bez običnih `<select>`. Bočni paneli editora (kampanja, pravila, nivo) su sticky.
- Učitavanje: skeleton umjesto "Učitavam…" (`src/components/ui/skeleton.tsx` `Skeleton` / `SkeletonInline` za tekst, oblici u `src/components/skeletons.tsx`: `PageSkeleton` sa pravim zaglavljem, `TableSkeleton` / `TableRowsSkeleton`, `SchemaFormSkeleton`, `CardSkeleton`, `FieldsCardSkeleton`, `CardGridSkeleton`, `StatSkeleton`, `MessageSkeleton`), iste veličine kao sadržaj, pa se kutije ne povećaju kad stignu podaci.
- Pregled (`/`, `GET /admin/stats/overview`): brojke (aktivni sada / danas / sedmica / mjesec, igrači, partije, prihod, reklame), aktivni po danu, platforme, partije po igri i načinu, po danu i po satu (lokalno vrijeme), prihod iz stora po danu i po proizvodu, reklame, prodavnica za coinse, otkud se otvara prodavnica i koje se dugme pritiska (sa kupljeno i konverzijom), najčešći igrači, web stranica (posjetioci, stranice, izvori), pa pravila koja važe i zadnji mečevi. Grafikoni bez biblioteke u `src/components/charts.tsx` (`Kpi`, `ColumnChart`, `BarList`, `StackBar`; boje platformi `--chart-ios` / `--chart-android` u `globals.css`), nazivi u `src/lib/stats.ts`.
- Igrači (`/players`, `/players/[id]`): lista (pretraga, platforma, poredak; stanje u adresi) i igrač: online / zadnji put, aktivni dani (90 dana kvadratići, sati igranja), igre po načinu, kampanje (nivoi, ★, poglavlje), kupovine sa cijenom i statusom, reklame, kupljeno za coinse, šta je pritiskao u prodavnici, profil (prijava, uređaji, novčanik, društvo, rang liste), zadnje partije.
- Forme pravila nastaju iz Zod šema (`z.toJSONSchema`) kroz `src/components/schema-form.tsx`. Novi parametar u šemi se sam pojavi u formi.
- Simulacija (`src/lib/simulate.ts`) vrti `packages/bots` na Node strani (bot igra sve načine Peaksa, Spin Yamb, FreeCell i Kockice (upisuje na 350+ bodova poteza); FreeCell bot prvo traži rješenje (`planFreeCell`, best-first) i rješava ~90% dijeljenja, najviše 200 partija po simulaciji).
- Sezone prikazuju poredak po rang listi: TriPeaks, Golf, Piramida, Mahjong, FreeCell lako / srednje / teško, Kockice, Spider lako / srednje / teško, Spin Yamb sprint / klasik (Spider i FreeCell brza igra po težini: `freecell-easy`, `freecell`, `freecell-hard`, isto za Spider). Nagrade imaju i "lako / teško: riješena partija" za obje igre.
- Editor nivoa postavlja i prepreke (PLAN A1.11): alat Ključ i Džoker, a za kartu prepreku (lanac, led, bomba, lokot boje) i bonus (zlatna, sat). Na stolu se vide oznake ⛓ ❄ 💣 ♥/♠ ★ ⏱. Grupni lanac (PLAN A13.4): Shift/Ctrl + klik bira više karata (isprekidan cijan obrub), kartica "Grupa" ima "Zaključaj grupu ključem" i "Skini prepreke"; izabran ključ pokazuje koliko karata otključava. Ključ ispod svoje grupe je greška rasporeda.
- Nivoi imaju način igre (TriPeaks, Golf, Piramida, Mahjong). Za Golf, Piramidu i Mahjong (Toranj, 72) editor nudi standardni raspored (`standardTiles` iz rules-schema). Turnir za Peaks bira način.
- Kampanje (PLAN A8, `/campaigns`, `/campaigns/[id]`): po jedna objavljena za svaku igru. Editor uređuje poglavlja (naziv, ★ za ulaz, nagrada sa pomoćima, uvod i kraj priče), nivoe (raspored iz editora nivoa za Peaks/Mahjong sa prikazom, seed za FreeCell/Spider, izmjena pravila kao JSON spojen sa pravilima kampanje igre, uslov pobjede (prazno = zadani za igru) i do 3 cilja za zvjezdice sa tekstom kao u aplikaciji, uslov ≥ / ≤ / = i crvena oznaka za obrnut cilj; "Simuliraj" predlaže i uslov pobjede, replika prije nivoa, dugme "👑 Boss nivo" koje doda ili skine zadano boss pravilo, PLAN A11), temu poglavlja (PLAN A12.3, izlog kupovne teme) i temu kao nagradu poglavlja ("Nagrada: tema"; nagrada za mjesto u Sezonama ima isto polje) i redoslijed. Cijene tema su u Nagradama (`economy.themes`), proba teme poslije poglavlja (sati) je u grupi "Energija i prodavnica", a store paket teme u katalogu proizvoda (polje "daje teme": niz izbora, `schema-form` crta padajući meni po stavci). Teme iz kataloga (bez nove verzije aplikacije) su u Nagradama, grupa "Energija i prodavnica" → "Teme iz kataloga" (prazan niz objekata ima dugme "Dodaj" sa praznom stavkom iz šeme, boje imaju birač boje); polja sa temom (`themeKey` u meta, poglavlje, nagrada, sezona) nude ugrađene i teme iz kataloga (`src/lib/themes.ts`, `useThemeOptions`). "Simuliraj" (`suggestLevelGoals` u `simulate.ts`) zove iste funkcije kao `pnpm gen:campaign` (`suggest*Goals` iz `packages/bots`). Snimanje = nacrt (nova verzija), "Objavi" ga daje igračima; nivo kojem se promijene pravila, seed ili raspored dobije novu verziju sam. Priča se uređuje u `src/components/story-editor.tsx` (pregled kao u aplikaciji).
- Kontakt: poruke sa web stranice (nove / riješene / sve), odgovor otvara mail klijent, brisanje.
- Ekonomija (`/economy`, PLAN A9 faza 4): statistika po izvoru u ledgeru (1/7/30/90 dana), igrač (pretraga, novčanik, preostale reklame, istorija, poklon podrške). Katalog proizvoda u storu i limiti reklama su u Nagradama.
- Nagrade, Misije, Sezone: svaka izmjena je nova verzija u backendu (`Setting`) i važi odmah. Nagrade imaju i grupu "Energija i prodavnica" (PLAN A9: maksimum i punjenje ⚡, trošak kampanje i online meča, cijene u prodavnici za coinse); stavke prodavnice nose naziv u labeli jer forma ugniježđene objekte crta bez podnaslova. Sezone prikazuju i poredak tekuće / prošle sezone (`GET /season`).
- Next 16 ima svoja pravila (vidi `AGENTS.md` i `node_modules/next/dist/docs`). `cacheComponents` je isključen.
- Ikonice (`src/app/icon.svg`, `apple-icon.png`, `favicon.ico`, `public/logo.svg`) pravi `pnpm gen:icons` u `../app`.
- Postojeći lint nalazi (`no-explicit-any` u `api.ts`, `set-state-in-effect` u `lang.tsx`, neke stranice) su stari; nove datoteke drže lint čistim.
