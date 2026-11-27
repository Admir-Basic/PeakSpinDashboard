# PeakSpin dashboard

Next.js 16 (App Router, Turbopack) + shadcn/ui (Base UI, Tailwind 4). Admin panel: pravila, nivoi, mečevi, nagrade, misije, sezone, turniri.

```bash
pnpm install
pnpm dev        # http://localhost:3100 (backend mora raditi: admin API na :2568)
pnpm build && pnpm start
```

Okruženje (`.env.example`): `GAME_SERVER_HTTP` (default `http://127.0.0.1:2568`), `ADMIN_TOKEN` (default `dev-admin`, isti kao na backendu), `DASHBOARD_PASSWORD` (prijava; bez nje je u razvoju otvoren, a u produkciji zaključan), opcionalno `DASHBOARD_SECRET`. Token ostaje na serveru dashboarda (server akcije u `src/lib/api.ts`) i ne ide u browser.

Zajednički paketi su kopija u `packages/` (isti u app i backend repozitoriju): poslije izmjene `pnpm shared:push`, provjera `pnpm shared:check`.

## Stranice

- **Prijava** (`/login`): lozinka iz `DASHBOARD_PASSWORD`, sesija 12 h, dugme Odjava u meniju.
- **Nagrade, Misije, Sezone, Turniri**: forme iz Zod šema, svaka izmjena je nova verzija na backendu; Sezone prikazuju i poredak tekuće i prošle sezone.

- **Pregled** (`/`): status servera, pravila koja trenutno važe po igri i modu, zadnji mečevi (verifikovano / LAN / sumnjivo).
- **Pravila** (`/rulesets`, `/rulesets/[id]`):
  - Forma se crta iz JSON Scheme (`z.toJSONSchema`, iste opcije kao `pnpm gen:json` u backendu) sa labelama bs/en, pomoći, jedinicom i 🔒 iz `.meta(m(...))`. Novo polje u Zod šemi samo dobije svoje mjesto u formi.
  - Zod validacija uživo: greška stoji uz polje, a ima i lista grešaka.
  - Target: globalno, modovi, event ili preset za grupe.
  - Spin Yamb: izbor varijante ciljeva (`applyGoalPreset` / `detectGoalPreset`) i prikaz ciljeva po rundama.
  - JSON prikaz za ručne izmjene.
  - **Simuliraj**: bot iz `packages/bots` odigra 100–1000 partija na serveru admina.
  - Nacrt → Objavi. Objavljena verzija se ne mijenja: izmjena pravi novi nacrt (v+1), a stara verzija važi dok se nova ne objavi.
- **Nivoi** (`/layouts`, `/layouts/[id]`):
  - Editor stola: klik dodaje kartu ili ključ u izabranom sloju (korak pola karte), strelice pomjeraju, PageUp/PageDown mijenja sloj, Delete briše.
  - Karta može biti pod lancem ključa.
  - `compileLayout` se računa uživo: slobodne karte su bijele, a strukturne greške se odmah vide.
  - **Simuliraj** koristi pravila koja trenutno važe za brzu igru i predlaže pragove zvjezdica (1★ ≈ p25, 2★ ≈ p50, 3★ ≈ p90).

`cacheComponents` je isključen (`next.config.ts`): sve stranice su dinamične i nema smisla tražiti `<Suspense>` oko `useParams`.
