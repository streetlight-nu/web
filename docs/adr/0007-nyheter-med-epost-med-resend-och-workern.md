# Nyheter med e-post med Resend och Workern

Föreningen samlade in prenumerationer med ett formulär hos Wix, och inlägg skickades inte som e-post från sajten. Nu har sajten ett eget formulär och en knapp i Pages CMS som skickar ett publicerat inlägg som e-post. E-posttjänsten är Resend, som ADR 0005 och 0006 förberedde. Koden ligger i `src/worker/prenumeration.ts`, `src/worker/resend.ts`, `src/lib/utskick.ts`, `src/lib/epostmall.ts` och `src/pages/nyheter/[slug]/epost.html.ts`.

- **Dubbel bekräftelse utan lagring.** Formuläret på Nyheter postar till `/api/prenumeration`. Workern kontrollerar adressen och Medgivandet och skickar ett mejl med en länk. Länken bär adressen och tiden, signerade med HMAC-SHA256 (Worker-secret `PRENUMERATION_HEMLIGHET`), och gäller i sju dagar. Först när länken öppnas (`/api/prenumeration/bekrafta`) blir adressen en kontakt i Resends segment (`RESEND_SEGMENT_ID`). En adress som aldrig bekräftas sparas ingenstans. Beviset för Medgivandet är att länken i mejlet öppnades.
- **Varje svar är en omdirigering till en statisk sida** (`/nyheter-med-epost/bekrafta`, `/klart`, `/gick-inte`), så formuläret fungerar utan JavaScript. Svaret är detsamma oavsett om adressen redan prenumererar, så formuläret avslöjar inte vem som gör det.
- **Bara `www.streetlight.nu` anropar Resend.** En förhandsversion delar Workerns secrets (ADR 0006). På alla andra värdar går Workern igenom samma steg utan att skicka eller spara något. Det löser frågan som ADR 0006 lämnade öppen.
- **Skräp:** ett dolt fält som människor inte ser. Turnstile kräver ett Cloudflare-konto som ännu inte finns, och dubbel bekräftelse gör att en robot inte kan lägga in någon i listan. Den kan bara få ett bekräftelsemejl skickat.
- **Utskick från Pages CMS.** Knappen **Skicka som e-post** på ett inlägg (Pages CMS Actions) kör `.github/workflows/skicka-inlagg.yml` med inläggets sökväg. Skriptet hämtar inläggets e-postversion från den publicerade sajten (`/nyheter/<slug>/epost.html`, byggd av Astro från samma Markdown som sidan) och skapar en Resend-broadcast till segmentet. Inget skickas förrän inlägget finns på sajten. Broadcasten heter `inlagg:<slug>`, och ett inlägg som redan har en skickas inte igen. Ett prov går bara till repo-secret `PROVMOTTAGARE` och kan upprepas. Exempelinlägg skickas inte till alla.
- **Avanmälan** sköts av Resend: varje utskick har länken `{{{RESEND_UNSUBSCRIBE_URL}}}`.
- **Flaggan `egenPrenumeration`** (`ejProduktion` tills vidare) väljer mellan det egna formuläret och Wix. Wix finns kvar i produktion tills flytten till Cloudflare är klar och Resend är inställt.

## Vad som behövs innan det slås på

Domänen `streetlight.nu` verifierad hos Resend (SPF, DKIM), ett segment, Worker-secrets `RESEND_API_KEY`, `RESEND_SEGMENT_ID` och `PRENUMERATION_HEMLIGHET`, repo-secrets `RESEND_API_KEY`, `RESEND_SEGMENT_ID` och `PROVMOTTAGARE`, och att knappen fungerar i den hostade Pages CMS (Actions kräver behörigheten Actions: write för Pages CMS GitHub App). Avsändaren `nyheter@streetlight.nu` är en gissning tills föreningen bestämmer adressen. Prenumeranterna hos Wix flyttas inte av koden.

## Övervägda alternativ

- **Brevo**, som `docs/research/epostutskick-tjanster.md` rekommenderade eftersom data lagras i EU. Resend lagrar kontoinformation och kontakter i USA även när mejlen skickas från Irland (https://resend.com/docs/dashboard/domains/regions). Föreningen valde Resend (ADR 0005). Allt som rör Resend ligger i `src/worker/resend.ts` och `src/lib/utskick.ts`, så tjänsten går att byta.
- **Spara obekräftade adresser hos Resend** med `unsubscribed: true`: enklare länk, men personuppgifter för den som aldrig bekräftade.
- **Bygga mejlet i GitHub Action i stället för i Astro**: då finns två mallar för samma inlägg, och mejlet kan skickas innan sidan är publicerad.
- **Skicka automatiskt när ett inlägg sparas**: ett klick mindre, men ett sparat utkast eller en rättning skulle gå ut till alla.
- **Ämnen som Resend-topics**: varje Ämne som eget val. Inte i första versionen, alla får alla inlägg.

## Kända begränsningar

- Program som följer länkar i mejl med GET (vissa företags säkerhetsfilter) kan bekräfta åt mottagaren.
- Vad Resend svarar när en kontakt redan finns, eller redan ligger i segmentet, är inte dokumenterat. Workern prövar att skapa kontakten och uppdaterar den annars.
