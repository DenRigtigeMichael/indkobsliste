# Indkøbsliste

Fælles indkøbsliste til et par — dansk UI, afdelinger, live afkrydsning via polling, og frekvensfremhævning når det er tid at købe igen.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- SQLite (`better-sqlite3`) — lokalt `data/indkobsliste.db`, på Railway typisk `/data/indkobsliste.sqlite`
- PWA-klar (web manifest + Apple touch icon)

## Kør lokalt

```bash
npm install
npm run dev
```

Åbn [http://127.0.0.1:43145](http://127.0.0.1:43145).

## Sådan virker det

1. **Opret fælles liste** på forsiden — I får en husstandskode (fx `7K2M9P`).
2. Del **koden eller linket** `/h/KODE` med din partner.
3. Begge ser samme liste. Afkrydsninger synkroniseres ca. hvert 2. sekund.
4. Træk-og-slip for at sortere inden for afdelingen, tryk på navnet for at rette, skrive en kort note eller skifte afdeling, eller fjern med skraldespanden — rækkefølgen gemmes og synces. Noten vises under navnet i afdelingen og på dagens køb.
5. Når en vare markeres købt, gemmes tidspunktet. Efter mindst to køb estimeres typisk interval (median). Når tiden er gået, **fremhæves varen med farve** (gul ≈ snart, koral ≈ bør købes). Afkryds/fjern flueben pr. vare via checkbox — varerne bliver på listen.
6. **Husholdning** (`/husholdning`) er rengøringsplanen for samme husstand. Linket ligger under titlen på indkøbslisten.

## Husholdning

`/husholdning` åbner sidste husstand, eller beder om den samme kode som listen. Planen ligger på `/husholdning/KODE`.

- **Ugens rengøring** øverst viser de pligter, der er tid til i den aktuelle uge (mandag–søndag). En pligt der er forsinket, bliver stående til den er gjort.
- Intervallet sættes selv: hver uge, hver 14. dag, hver 3./4./6./8. uge, et eget antal dage, eller en ekstra opgave der kun skal gøres én gang.
- Næste gang regnes fra sidste afkrydsning. **Sidst gjort** kan sættes, når I flytter en eksisterende plan ind, så sengetøj ikke står som forfaldent hvis det blev skiftet for nylig.
- Når I trykker **Gjort**, forsvinder pligten fra ugens rengøring og kommer igen, når intervallet er gået. Datoen kan rettes ved at åbne pligten.
- **Til ugen** står på enhver pligt, der ikke allerede er på ugens rengøring — også selv om den er gjort, eller intervallet ikke er nået. Den lægges på listen som ikke gjort. Bliver den ikke gjort, er den væk igen næste uge. Bliver den gjort, starter intervallet forfra.
- Hver pligt har en **farve**. Der er ingen kategorier.
- En pligt kan have en kort note. Den vises under navnet på pligten og på ugens rengøring.
- Navne og noter krypteres på samme måde som varenavne.
- En tom rengøringsliste tilbyder at starte tom eller fra en startliste (`src/lib/chore-starters.ts`: Grundliste, Hele hjemmet, Sjældne opgaver). Man kan også kopiere pligterne fra en anden husstand ved at indtaste dens kode. Kopien krypteres igen med den nye husstands nøgle og tager ikke historik med.

## Hvor-liste: uger på året

Hvert sted på `/hvor/KODE` kan markeres med de uger (1–53), hvor det er tilgængeligt. Tryk på en uge for at slå den til eller fra, eller træk hen over flere uger. De valgte uger vises på stedet og gemmes krypteret. **Aktuelt** øverst viser de steder, der er markeret for den aktuelle uge. Steder uden uger vises ikke der.

## CSV-eksport og import

Under **Indstillinger** kan Hvor-listen, indkøbslisten og husholdningen eksporteres og importeres som CSV. Eksport dekrypteres i browseren, så filen er læsbar. Import krypteres i browseren, før noget sendes til serveren.

| Liste | Kolonner |
| --- | --- |
| Hvor-liste | `category,name,note,latitude,longitude,weeks` |
| Indkøbsliste | `name,category,note` |
| Husholdning | `name,interval_days,color,note,last_done` |

- Kun `name` er påkrævet. Komma, semikolon og tabulator accepteres. Højst 500 rækker og 1 MB.
- Hvor-liste: en ny `category` oprettes, tom bliver `Andet`/`Other`. `latitude` og `longitude` angives begge eller ingen. `weeks` skrives som `"12-17,40"`.
- Indkøbsliste: `category` skal være en eksisterende afdeling, tom bruger den første.
- Husholdning: `interval_days` 0–366 (0 = én gang, tom = 7), `color` er et palette-id, `last_done` er `ÅÅÅÅ-MM-DD`.
- Import tilføjer kun nye rækker. Rækker med et navn, der allerede findes (på Hvor-listen samme kategori og navn), springes over. Eksisterende rækker, købshistorik og afkrydsninger ændres aldrig. Nye varer kommer ind uden flueben.

## Afdelinger (kategorier)

Afdelinger og farver gemmes i **SQLite** (på Railway i volume `/data`), så begge telefoner ser ændringer med det samme. I bunden af listen findes **Kategorier**, hvor I kan oprette, omdøbe, farvelægge, flytte og fjerne afdelinger. Når en afdeling fjernes, flyttes dens varer til en anden afdeling — ingen varer eller købshistorik slettes.

Første gang appen starter, seeds kataloget fra **`kategorier.ini`** (eller indbyggede standarder):

```
Grønt
Tørvare
Hygiejne
Mælkeprodukter
Animal
Drikkevare/Snacks
Husholdning
```

Gamle varer med `Vin` / `Kød/fisk` omdøbes automatisk til `Drikkevare/Snacks` / `Animal`.

## Scripts

| Script          | Beskrivelse                                      |
| --------------- | ------------------------------------------------ |
| `npm run dev`   | Dev-server på port **43145**                     |
| `npm run build` | Production build                                 |
| `npm run start` | Production (`0.0.0.0`, port fra `PORT` eller 43145) |
| `npm run lint`  | ESLint                                           |
| `npm run test:admin` | Sammentællinger og admin-adgangskode       |

## Deploy på Railway (Hobby)

Ingen separat database-service — SQLite på et Volume er nok.

1. Push projektet til **GitHub** og opret et nyt projekt i [Railway](https://railway.app) → **Deploy from GitHub**.
2. Railway bygger med Nixpacks (`npm ci --include=dev --include=optional` → `npm run build` = `next build --webpack`) og starter med `npm start` (lytter på `PORT`). Production build bruger PostCSS (`@tailwindcss/postcss`) i stedet for Turbopack CSS — undgår `lightningcss.linux-x64-gnu.node` module-not-found når optional native deps mangler/fejler.
3. Tilføj et **Volume** og mount det på **`/data`** (persistens mellem deploys).
4. Valgfri env (anbefalet eksplicit):
   - `DATABASE_PATH=/data/indkobsliste.sqlite`  
   Hvis `/data` findes (eller `RAILWAY_ENVIRONMENT` er sat), bruges `/data/indkobsliste.sqlite` automatisk uden env.
   - `ADMIN_PASSWORD` — lang tilfældig adgangskode til ejersiden `/admin`. Uden den er siden lukket. Se [Admin](#admin-ejer).
5. Deploy. Åbn den offentlige Railway-URL. Opret husstand → del linket `/h/KODE` med din partner.

**Bemærk:** Ét app-instans (single replica) — SQLite tåler ikke flere samtidige writere på tværs af containere. Hold **replicas = 1**.

Lokalt uden Railway:

```bash
npm run build
npm start
# eller med custom sti:
DATABASE_PATH=./data/indkobsliste.db npm start
```

## Sprog

- Standard efter hostnavn (første besøg / ingen override):
  - **engelsk** på `householdlist.eu` / `www.householdlist.eu`
  - **dansk** på `indkoebsliste.dk` / `www.indkoebsliste.dk`, Railway (`*.railway.app`) og localhost
- Override: vælg under **Indstillinger** (tandhjul) — gemmes i `localStorage` på enheden og vinder over hostname.
- **Stor tekst:** slå til under **Indstillinger** (tandhjul) på indkøbslisten og husholdningen. Gør varenavne og pligtnavne større på denne telefon. Gemmes i `localStorage` og gælder begge visninger.

## Kryptering (client-side)

- Varenavne, noter på varer og pligter, rengøringspligtnavne og Hvor-listens felter (inkl. uger) krypteres i browseren med **AES-GCM** før de gemmes.
- Nøglen udledes med **PBKDF2** fra husstandskoden + et per-husstand `crypto_salt` (server) + app-pepper.
- SQLite gemmer ciphertext (`enc1.<iv>.<ciphertext>`); udvikler/host ser ikke plaintext varenavne eller noter i DB-dumps. En tom note gemmes som tom streng. Noter er højst 120 tegn.
- Første load af gamle plaintext-lister migrerer automatisk (client encrypt + rewrite).
- Afdelingsnavne (fælles katalog) er stadig plaintext — de er ikke husstands-hemmeligheder.
- **Begrænsning:** alle med husstandskoden (inkl. koden i URL `/h/KODE`) kan dekryptere. Kryptering beskytter mod DB-adgang uden koden, ikke mod dem der har linket.

## Admin (ejer)

`/admin` viser kun sammentællinger af **husstande** (ikke enheder eller personer):

- **Husstande i alt**
- **Aktive seneste 7 dage** — rullende vindue på 7 døgn, UTC. En husstand tæller, når dens liste er blevet åbnet (`GET /api/households/:code`), også uden ændringer.
- **Aktive denne ISO-uge** — mandag 00:00 UTC til næste mandag. Samme åbning tæller.
- **Nye denne ISO-uge** — husstande oprettet i den uge.
- **Seneste 8 ISO-uger** — antal forskellige husstande med aktivitet pr. uge.

Tidspunktet gemmes i `households.last_seen_at` og i `household_weeks` (én række pr. husstand pr. ISO-uge), højst hvert 15. minut, så polling ikke skriver ved hvert kald. Et ugeskifte gemmes med det samme.

Eksisterende husstande udfyldes én gang ud fra `households.created_at`, `items.created_at` / `items.updated_at` og `purchases.purchased_at`. Siden og `GET /api/admin/stats` viser ingen husstandskoder og ingen varenavne.

Adgang kræver env-variablen **`ADMIN_PASSWORD`** (lang tilfældig streng). Sæt den under Railway → Variables. Mellemrum omkring værdien ignoreres. Uden variablen (eller hvis den er tom) er `/admin` og `/api/admin/*` lukket — der er intet login, og stats kan ikke hentes. Med variablen sættes et **httpOnly**-cookie (12 timer, `SameSite=Lax`) efter login. Skift adgangskoden for at ugyldiggøre gamle sessions.

Lokalt:

```bash
ADMIN_PASSWORD='en-lang-tilfaeldig-kode' npm run dev
```

Åbn `/admin`. Uden variablen står der, at admin er slået fra, og `/api/admin/stats` svarer 404.

## Bemærkninger (v1-defaults)

- Ingen tung auth — adgang er kendskab til husstandskoden/linket.
- Data ligger i SQLite (lokalt eller på Railway Volume) — egnet til single-node.
- Frekvens kræver ≥2 køb før estimat; I kan altid tilføje varer manuelt.
