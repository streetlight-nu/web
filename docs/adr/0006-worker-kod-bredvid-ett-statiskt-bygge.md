# Worker-kod bredvid ett statiskt bygge

Sajten är ett statiskt Astro-bygge (ADR 0001) och ska förbli det. Nyhetsbrevet med Resend kräver ändå kod på servern: ett anrop som lägger en besökare i Resends lista och skickar ett bekräftelsemejl, utan att nyckeln hamnar i webbläsaren. Därför finns en liten Worker (`src/worker/index.ts`) bredvid det statiska bygget.

- **Astro bygger som förut** (`output: "static"`) till `dist/`. Adaptern `@astrojs/cloudflare` används inte. Den ger serverrendering som vi inte behöver och ändrar bygget som testerna, funktionsflaggorna och datafilerna vilar på.
- **Workern kör bara först för `/api/*`** (`run_worker_first` i `wrangler.jsonc`). Alla andra förfrågningar går direkt till Static Assets, utan att någon kod körs, och en sida som inte finns ger 404 (`not_found_handling`). Rubriker som gäller hela sajten ligger i `public/_headers`.
- **`/api/*` är det enda stället där sajten har kod på servern.** Allt annat ska fortsätta vara filer. En ny väg läggs till i `hantera()` och enhetstestas i `tests/unit/worker.test.ts`. Playwright provar Workern, `_headers` och 404 mot `wrangler dev` (`tests/e2e/worker.spec.ts`).
- **Hemligheter** (till exempel Resend-nyckeln) är Worker-secrets och ligger aldrig i repot eller i `src/data/`. De tillkommer i `Miljo` i `src/worker/index.ts` när de används. En förhandsversion delar Workerns secrets, så en förhandsvisning av ett formulär som skriver till Resend skriver till den riktiga listan. Det måste lösas innan det första sådana anropet byggs. ADR 0007 löser det: bara `www.streetlight.nu` anropar Resend.
- **Skelettet har bara `/api/halsa`.** Nyhetsbrevet, med Resend, dubbel bekräftelse, Turnstile och en egen avsändardomän, byggs i en egen ändring och får en egen ADR.

## Övervägda alternativ

- **`@astrojs/cloudflare`**: ett bygge, men det ändrar hela bygget för några få anrop.
- **En separat Worker med egen adress**: renare uppdelning, men två publiceringar, CORS och två konfigurationer för något som är en handfull rader.
- **Formulärtjänst utan egen kod (som Wix idag)**: ingen kod att sköta, men inte Resend, och inte vår dubbla bekräftelse.
