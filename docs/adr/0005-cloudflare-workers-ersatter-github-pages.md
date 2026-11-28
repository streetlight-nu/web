# Cloudflare Workers ersätter GitHub Pages

Sajten publicerades på GitHub Pages. Pages serverar bara filer: ingen kod på servern, inga rubriker vi styr och ingen förhandsvisning av en pull request. Föreningen vill kunna skicka nyhetsbrev med Resend, vilket kräver några få anrop som kör kod på servern (ADR 0006). Därför publiceras sajten från och med nu på Cloudflare Workers med Static Assets, på samma adress, `https://www.streetlight.nu`.

- **Publiceringen går via GitHub Actions.** Jobbet `deploy` i `ci.yml` och `innehall.yml` kör `wrangler deploy` på `dist/` från bygget som klarade testerna. Cloudflares egen git-koppling används inte, eftersom den kan publicera innan Playwright och axe har körts. Den snabba vägen för Pages CMS (`innehall.yml`) och `concurrency`-gruppen finns kvar, nu under namnet `publicering`.
- **Bara `master` är produktion.** En pull request från repots egna grenar får en förhandsadress (`wrangler versions upload`) efter gröna tester, och adressen skrivs som en kommentar på pull requesten. Förhandsbygget är inte produktion (`MILJO` är tomt), så funktioner som är `ejProduktion` syns där och sidorna är märkta `noindex`. Ingen inloggning ligger framför. Läggs något i repot som inte ska synas före lansering får vi sätta Cloudflare Access framför förhandsadresserna.
- **Föreningen äger Cloudflare-kontot**, med minst två medlemmar och en roll-adress, inte en privatperson. Token för CI har bara behörighet att ändra Workers på föreningens konto (Cloudflare kan inte begränsa en token till en enda Worker). Den och konto-id ligger som repo-secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
- **Hela zonen `streetlight.nu` flyttar till Cloudflare**, eftersom en egen domän på en Worker kräver det. `www.streetlight.nu` är adressen, och `streetlight.nu` omdirigeras dit med en omdirigeringsregel i Cloudflare. Sajten ligger alltid på `/`, så `BASE_PATH` och repovariablerna `SITE_URL` och `BASE_PATH` behövs inte längre.
- **Flytten sker utan avbrott**: Workern prövas på `workers.dev`, zonen importeras och jämförs post för post (särskilt MX, SPF, DKIM, DMARC och TXT), nameservers byts, `www` kopplas till Workern, och först därefter stängs Pages. Medan Pages ligger kvar är återgång att peka tillbaka DNS. När `www.streetlight.nu` fungerar sätts `workers_dev` till `false` i `wrangler.jsonc`, så att sajten bara finns på en adress. Stegen finns som ett körbart skript, `scripts/flytta-till-cloudflare.sh`, som kan raderas när flytten är klar.

## Övervägda alternativ

- **Stanna på GitHub Pages och lägga Workern på en egen adress**: två platser att sköta, och formulär på sajten skulle anropa en annan ursprung (CORS, Turnstile och kakor blir svårare).
- **Cloudflare Pages**: Cloudflare rekommenderar numera Workers med Static Assets för nya sajter, och bara där finns Worker-koden i samma tjänst som filerna.
- **Cloudflares git-koppling (Workers Builds)**: enklare uppsättning, men publicerar utan vår testgrind och utan snabba vägen för Pages CMS.
- **Förhandsadresser bara för dem som har Cloudflare-konto (Access)**: tryggare, men kräver att varje granskare läggs till. Vi börjar utan och lägger till det när något behöver döljas.
